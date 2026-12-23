import { create } from "zustand";
import { toast } from "sonner";
import {
  api,
  blockedReason,
  defaultProfile,
  type Cart,
  type Dish,
  type Profile,
  type User,
  type Order,
  type OrderPreview,
  type ToolCall,
} from "./api";
import {
  apologyEvents,
  cannotHearEvents,
  confirmationStep,
  detectLanguage,
  editEvents,
  fillerEvent,
  greetingEvents,
  highValueEvents,
  orderEvents,
  placeFailedEvents,
  streamAgent,
  type AgentEvent,
  type Emotion,
  type Gesture,
  type Language,
} from "./agent";
export interface Message {
  id: string;
  role: "user" | "genie";
  text: string;
  tools: ToolCall[];
  dishes: Dish[];
  blocked: string[];
  preview: OrderPreview | null;
  order: Order | null;
  options: string[];
  streaming: boolean;
  error: boolean;
}
/** One sentence waiting to be spoken and captioned. */
export interface SayItem {
  id: string;
  text: string;
  emotion: Emotion;
  gesture?: Gesture;
  language?: Language;
}
const blank = (role: "user" | "genie", text = ""): Message => ({
  id: crypto.randomUUID(),
  role,
  text,
  tools: [],
  dishes: [],
  blocked: [],
  preview: null,
  order: null,
  options: [],
  streaming: false,
  error: false,
});
/** A tool call slower than this gets a spoken filler line. */
export const FILLER_AFTER_MS = 600;
interface AppState {
  user: User | null;
  profile: Profile;
  onboarded: boolean;
  cart: Cart;
  messages: Message[];
  busy: boolean;
  pending: OrderPreview | null;
  /** When the waiting bill was shown: only later utterances can confirm it. */
  pendingShownAt: number;
  /** The bill whose high-value amount was already said out loud. */
  amountSaidFor: string | null;
  activeOrder: Order | null;
  orders: Order[];
  replacement: { dish: Dish; quantity: number } | null;
  cartOpen: boolean;
  detail: Dish | null;
  draft: string;
  seated: boolean;
  emotion: Emotion;
  says: SayItem[];
  listenTick: number;
  board: Dish[];
  options: string[];
  blockedFlash: { id: string; reason: string } | null;
  language: Language;
  login: (user: User) => void;
  logout: () => void;
  saveProfile: (p: Profile) => Promise<void>;
  finishOnboarding: () => void;
  setDraft: (s: string) => void;
  setCartOpen: (open: boolean) => void;
  setDetail: (d: Dish | null) => void;
  add: (dish: Dish, quantity?: number) => boolean;
  quantity: (id: string, q: number) => void;
  replaceCart: () => void;
  keepCart: () => void;
  sit: () => void;
  send: (text: string, heardAt?: number) => Promise<void>;
  confirm: (ack?: boolean) => Promise<void>;
  cancel: () => Promise<void>;
  edit: () => void;
  reorder: (o: Order) => void;
  shiftSay: () => void;
  clearSays: () => void;
  cannotHear: () => void;
  dismissBlocked: () => void;
}
export const useApp = create<AppState>((set, get) => {
  const spoke = new Set<string>();
  let filler: ReturnType<typeof setTimeout> | undefined;
  const conversationId = crypto.randomUUID();
  const patch = (id: string, fn: (m: Message) => Message) =>
    set((s) => ({ messages: s.messages.map((m) => (m.id === id ? fn(m) : m)) }));
  /** Applies one agent event to the scene state; `id` is the transcript entry it belongs to. */
  const apply = (event: AgentEvent, id: string) => {
    switch (event.type) {
      case "token":
        patch(id, (m) => ({ ...m, text: m.text + event.text }));
        break;
      case "say": {
        spoke.add(id);
        patch(id, (m) => ({ ...m, text: m.text ? `${m.text} ${event.text}` : event.text }));
        const { type: _type, ...rest } = event;
        set((s) => ({ says: [...s.says, { id: crypto.randomUUID(), ...rest }] }));
        break;
      }
      case "emotion":
        set({ emotion: event.value });
        break;
      case "listen":
        set((s) => ({ listenTick: s.listenTick + 1 }));
        break;
      case "tool_call_start":
        patch(id, (m) => ({ ...m, tools: [...m.tools, event.tool] }));
        clearTimeout(filler);
        filler = setTimeout(() => apply(fillerEvent(get().language), id), FILLER_AFTER_MS);
        break;
      case "tool_call_result":
        clearTimeout(filler);
        patch(id, (m) => ({
          ...m,
          tools: m.tools.map((t) => (t.id === event.tool.id ? event.tool : t)),
        }));
        break;
      case "dish_cards":
        patch(id, (m) => ({ ...m, dishes: event.dishes }));
        if (event.dishes.length) set({ board: event.dishes });
        break;
      case "blocked":
        patch(id, (m) => ({ ...m, blocked: [...m.blocked, event.reason] }));
        if (!event.reason.startsWith("Flagged"))
          set({ blockedFlash: { id: crypto.randomUUID(), reason: event.reason } });
        break;
      case "cart_change": {
        if (
          event.replace &&
          (!get().cart.restaurantId || get().cart.restaurantId === event.dish.restaurantId)
        )
          set({ cart: { items: [], restaurantId: null } });
        const existing = get().cart.items.find((i) => i.dish.id === event.dish.id);
        if (existing) get().quantity(event.dish.id, event.quantity);
        else get().add(event.dish, event.quantity);
        break;
      }
      case "cart_preview":
        set({ pending: event.preview, pendingShownAt: Date.now(), amountSaidFor: null });
        patch(id, (m) => ({ ...m, preview: event.preview }));
        break;
      case "order_update":
        set((s) => ({
          activeOrder: event.order,
          orders: s.orders.map((o) => (o.id === event.order.id ? event.order : o)),
          messages: s.messages.map((m) =>
            m.id === id || m.order?.id === event.order.id ? { ...m, order: event.order } : m,
          ),
        }));
        break;
      case "suggestions":
        patch(id, (m) => ({ ...m, options: event.options }));
        set({ options: event.options });
        break;
      case "done": {
        // A backend that only streams tokens still gets spoken and captioned.
        const text = get().messages.find((m) => m.id === id)?.text;
        if (!spoke.has(id) && text)
          set((s) => ({
            says: [...s.says, { id: crypto.randomUUID(), text, emotion: "speaking" }],
          }));
        break;
      }
    }
  };
  /** The waiter says something on his own (greeting, tracking news, apologies). */
  const announce = (events: AgentEvent[]) => {
    const m = blank("genie");
    set((s) => ({ messages: [...s.messages, m] }));
    for (const event of events) apply(event, m.id);
  };
  return {
    user: null,
    profile: { ...defaultProfile },
    onboarded: false,
    cart: { items: [], restaurantId: null },
    messages: [],
    busy: false,
    pending: null,
    pendingShownAt: 0,
    amountSaidFor: null,
    activeOrder: null,
    orders: [],
    replacement: null,
    cartOpen: false,
    detail: null,
    draft: "",
    seated: false,
    emotion: "idle",
    says: [],
    listenTick: 0,
    board: [],
    options: [],
    blockedFlash: null,
    language: "en",
    login: (user) => set({ user }),
    logout: () =>
      set({
        user: null,
        cart: { items: [], restaurantId: null },
        messages: [],
        pending: null,
        activeOrder: null,
        seated: false,
        says: [],
        board: [],
        options: [],
        blockedFlash: null,
      }),
    saveProfile: async (profile) => {
      await api.saveProfile(profile);
      set((s) => {
        const items = s.cart.items.filter((i) => !blockedReason(i.dish, profile));
        return {
          profile,
          pending: null,
          cart: { items, restaurantId: items[0]?.dish.restaurantId ?? null },
        };
      });
      toast.success("Profile updated");
    },
    finishOnboarding: () => set({ onboarded: true }),
    setDraft: (draft) => set({ draft }),
    setCartOpen: (cartOpen) => set({ cartOpen }),
    setDetail: (detail) => set({ detail }),
    add: (dish, quantity = 1) => {
      const { profile, cart } = get();
      const reason = blockedReason(dish, profile);
      if (reason) {
        toast.error(`Blocked: ${reason}`);
        return false;
      }
      if (cart.restaurantId && cart.restaurantId !== dish.restaurantId) {
        set({ replacement: { dish, quantity } });
        return false;
      }
      const existing = cart.items.find((i) => i.dish.id === dish.id);
      set({
        cart: {
          restaurantId: dish.restaurantId,
          items: existing
            ? cart.items.map((i) =>
                i.dish.id === dish.id ? { ...i, quantity: i.quantity + quantity } : i,
              )
            : [...cart.items, { dish, quantity }],
        },
        pending: null,
      });
      return true;
    },
    quantity: (id, q) => {
      const items = get()
        .cart.items.map((i) => (i.dish.id === id ? { ...i, quantity: Math.min(99, q) } : i))
        .filter((i) => i.quantity > 0);
      set({ cart: { items, restaurantId: items[0]?.dish.restaurantId ?? null }, pending: null });
      if (items.length && !get().busy) void get().send("Review my cart");
    },
    replaceCart: () => {
      const r = get().replacement;
      if (r)
        set({
          cart: { restaurantId: r.dish.restaurantId, items: [r] },
          replacement: null,
          pending: null,
        });
    },
    keepCart: () => set({ replacement: null }),
    sit: () => {
      if (get().seated) return;
      set({ seated: true });
      const name = get().user?.name;
      announce(greetingEvents(name && name !== "Food lover" ? name : null));
    },
    send: async (text, heardAt = Date.now()) => {
      const raw = text.trim();
      if (get().busy || !raw) return;
      const language = detectLanguage(raw);
      const pending = get().pending;
      // Only a new user utterance, made after the bill was shown, can confirm it.
      const step = pending ? confirmationStep(raw, pending, get().amountSaidFor) : null;
      if (pending && step) {
        if (heardAt < get().pendingShownAt) return;
        set((s) => ({ messages: [...s.messages, blank("user", raw)], draft: "", language }));
        if (step === "place") await get().confirm(pending.total > 2000);
        else {
          set({ amountSaidFor: pending.confirmationId });
          announce(highValueEvents(pending, language));
        }
        return;
      }
      set({ pending: null, amountSaidFor: null, draft: "", options: [], language });
      const user = blank("user", raw);
      const genie = { ...blank("genie"), streaming: true };
      set((s) => ({ messages: [...s.messages, user, genie], busy: true, emotion: "thinking" }));
      try {
        const turns = get().messages
          .filter((message) => message.text.trim().length > 0)
          .map((message) => ({
            role: (message.role === "user" ? "user" : "assistant") as "user" | "assistant",
            content: message.text,
          }));
        const firstUserTurn = turns.findIndex((turn) => turn.role === "user");
        const history = firstUserTurn < 0 ? [] : turns.slice(firstUserTurn).slice(-60);
        for await (const event of streamAgent(raw, {
          profile: get().profile,
          cart: get().cart,
          activeOrder: get().activeOrder,
          hadPending: !!pending,
          language,
          history,
          conversationId,
        }))
          apply(event, genie.id);
      } catch (error) {
        patch(genie.id, (m) => ({ ...m, error: true }));
        if (import.meta.env["VITE_AGENT_API_BASE_URL"]) {
          const message = error instanceof Error && error.name !== "TypeError"
            ? error.message
            : "I couldn't reach the chat backend. Check that it is running on port 8787, then try again.";
          apply({ type: "blocked", reason: message }, genie.id);
          apply({ type: "say", text: message, emotion: "apologetic", language, gesture: "scratch_head" }, genie.id);
        } else {
          for (const event of apologyEvents(language)) apply(event, genie.id);
        }
      } finally {
        clearTimeout(filler);
        patch(genie.id, (m) => ({ ...m, streaming: false }));
        set({ busy: false, emotion: "idle" });
      }
    },
    confirm: async (ack = false) => {
      const { pending, profile, busy, language } = get();
      if (!pending || busy) return;
      set({ busy: true, emotion: "thinking" });
      const tool: ToolCall = {
        id: crypto.randomUUID(),
        name: "place_order",
        args: { confirmationId: pending.confirmationId },
        result: null,
        status: "running",
        durationMs: 0,
      };
      const m = { ...blank("genie"), tools: [tool] };
      set((s) => ({ messages: [...s.messages, m] }));
      const settle = (done: ToolCall) => patch(m.id, (message) => ({ ...message, tools: [done] }));
      try {
        const order = await api.place(pending, profile, true, ack);
        set((s) => ({
          pending: null,
          amountSaidFor: null,
          cart: { items: [], restaurantId: null },
          orders: [order, ...s.orders],
          board: [],
          options: [],
        }));
        settle({ ...tool, status: "success", durationMs: 180, result: { orderId: order.id } });
        for (const event of orderEvents(order, language)) apply(event, m.id);
        void (async () => {
          for await (const update of api.watchOrder(order.id))
            announce(orderEvents(update, get().language));
        })().catch(() => toast.error("Tracking paused. Open Orders to check your meal."));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not place order.");
        settle({
          ...tool,
          status: "error",
          durationMs: 180,
          result: { error: e instanceof Error ? e.message : "Confirmation required" },
        });
        for (const event of placeFailedEvents(language)) apply(event, m.id);
      } finally {
        set({ busy: false, emotion: "idle" });
      }
    },
    cancel: async () => {
      const o = get().activeOrder;
      if (!o) return;
      try {
        announce(orderEvents(await api.cancel(o.id), get().language));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not cancel");
      }
    },
    edit: () => {
      set({ pending: null, amountSaidFor: null, draft: "", cartOpen: true });
      announce(editEvents(get().language));
    },
    reorder: (o) => {
      const profile = get().profile;
      const unsafe = o.preview.items.find((i) => blockedReason(i.dish, profile));
      if (unsafe) {
        toast.error(`This order no longer matches your profile: ${unsafe.dish.name}`);
        return;
      }
      set({
        cart: {
          restaurantId: o.preview.restaurantId,
          items: o.preview.items.map((i) => ({ ...i })),
        },
        pending: null,
      });
      void get().send("Review my cart");
    },
    shiftSay: () => set((s) => ({ says: s.says.slice(1) })),
    clearSays: () => set({ says: [] }),
    cannotHear: () => announce(cannotHearEvents()),
    dismissBlocked: () => set({ blockedFlash: null }),
  };
});
