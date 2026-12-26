import { create } from "zustand";
import { toast } from "sonner";
import {
  api,
  HttpRequestError,
  blockedReason,
  defaultProfile,
  type Cart,
  type Dish,
  type Profile,
  type User,
  type Order,
  type OrderPreview,
  type Regular,
  type RebuildResult,
  type ToolCall,
} from "./api";
import {
  apologyEvents,
  cannotHearEvents,
  confirmationStep,
  detectLanguage,
  editEvents,
  greetingEvents,
  highValueEvents,
  orderEvents,
  placeFailedEvents,
  streamAgent,
  backendAgentEnabled,
  loadBackendOrders,
  loadBackendCart,
  loadBackendRegulars,
  watchBackendOrder,
  updateBackendCart,
  type AgentEvent,
  type Emotion,
  type Gesture,
  type Language,
} from "./agent";
import { usePrefs } from "./prefs";

function missingProfilePreferences(profile: Profile) {
  const missing: string[] = [];
  if (!profile.diet) missing.push("diet");
  if (!profile.preferences.allergensConfirmed) missing.push("allergensConfirmed");
  if (!profile.city) missing.push("city");
  if (!profile.address?.trim()) missing.push("address");
  if (!Number.isFinite(profile.budget) || profile.budget < 0) missing.push("budget");
  if (!profile.preferences.spice) missing.push("spice");
  return missing;
}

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
function reportSkipped(result: RebuildResult) {
  if (result.skipped.length) {
    const details = result.skipped.map((item) => `${item.name}: ${item.reason}`).join("; ");
    toast.error(`Skipped ${result.skipped.length} unsafe or unavailable item(s): ${details}`);
  }
}
function withoutSpokenOrderReference(text: string) {
  const uuid = /\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi;
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/\*\*?|__?|~~|`{1,3}/g, "")
    .replace(new RegExp(`(?:your\\s+)?order\\s*(?:id|number|reference)\\s*(?:is|:)?\\s*${uuid.source}`, "gi"), "Your order is confirmed")
    .replace(uuid, "")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}
const ackStorageKey = (userId: string) => `twiggy:acked-orders:${userId}`;

function readAckedOrders(userId: string): string[] {
  try {
    const raw = localStorage.getItem(ackStorageKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeAckedOrders(userId: string, ids: string[]) {
  try {
    localStorage.setItem(ackStorageKey(userId), JSON.stringify(ids));
  } catch {
    // Notification read state remains in memory if storage is unavailable.
  }
}

interface AppState {
  user: User | null;
  sessionLoading: boolean;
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
  acknowledgedOrders: string[];
  acknowledgeOrder: (orderId: string) => void;
  regulars: Regular[];
  regularsLoading: boolean;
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
  orderHistoryRequested: boolean;
  preferencesPromptOpen: boolean;
  tourReplayRequested: boolean;
  login: (user: User) => void;
  restoreSession: () => Promise<void>;
  loadOrders: () => Promise<void>;
  loadRegulars: () => Promise<void>;
  saveRegular: (dishId: string, quantity?: number, label?: string) => Promise<void>;
  removeRegular: (dishId: string) => Promise<void>;
  orderRegulars: (restaurantId?: string) => Promise<void>;
  clearOrderHistoryRequest: () => void;
  openPreferencesPrompt: () => void;
  closePreferencesPrompt: () => void;
  requestTourReplay: () => void;
  clearTourReplay: () => void;
  logout: (remote?: boolean) => void;
  saveProfile: (p: Profile) => Promise<void>;
  completeTour: () => Promise<void>;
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
  confirm: (ackOverBudget?: boolean, ackHighValue?: boolean) => Promise<void>;
  cancel: (orderId?: string) => Promise<void>;
  edit: () => void;
  reorder: (o: Order) => Promise<void>;
  shiftSay: () => void;
  clearSays: () => void;
  cannotHear: () => void;
  dismissBlocked: () => void;
}
export const useApp = create<AppState>((set, get) => {
  const spoke = new Set<string>();
  let backendCartQueue: Promise<unknown> = Promise.resolve();
  const watchingOrders = new Set<string>();
  const conversationId = crypto.randomUUID();
  const syncBackendCart = (profile: Profile, dishId: string, quantity: number, mode: "add" | "set", replaceCart = false) => {
    const task = backendCartQueue.then(() => updateBackendCart(profile, dishId, quantity, mode, replaceCart, usePrefs.getState().currentTime)).then((cart) => {
      set({ cart });
      return cart;
    });
    backendCartQueue = task.catch(() => undefined);
    return task;
  };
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
        const safeText = withoutSpokenOrderReference(event.text);
        patch(id, (m) => ({ ...m, text: m.text ? `${m.text} ${safeText}` : safeText }));
        const { type: _type, ...rest } = event;
        set((s) => ({ says: [...s.says, { id: crypto.randomUUID(), ...rest, text: safeText }] }));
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
        break;
      case "tool_call_result":
        patch(id, (m) => ({
          ...m,
          tools: m.tools.map((t) => (t.id === event.tool.id ? event.tool : t)),
        }));
        if (
          event.tool.status === "success" &&
          ["add_regular", "remove_regular"].includes(event.tool.name)
        ) void get().loadRegulars();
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
      case "cart_state":
        set({ cart: event.cart, pending: null, amountSaidFor: null });
        break;
      case "order_update": {
        const shouldWatch = backendAgentEnabled() &&
          event.order.status !== "DELIVERED" && event.order.status !== "CANCELLED" &&
          !watchingOrders.has(event.order.id);
        set((s) => ({
          activeOrder: event.order,
          pending: event.order.status === "PLACED" ? null : s.pending,
          amountSaidFor: event.order.status === "PLACED" ? null : s.amountSaidFor,
          cart: event.order.status === "PLACED" ? { items: [], restaurantId: null } : s.cart,
          orders: s.orders.some((o) => o.id === event.order.id)
            ? s.orders.map((o) => (o.id === event.order.id ? event.order : o))
            : [event.order, ...s.orders],
          messages: s.messages.map((m) =>
            m.id === id || m.order?.id === event.order.id ? { ...m, order: event.order } : m,
          ),
        }));
        if (shouldWatch) startOrderWatch(event.order.id);
        break;
      }
      case "suggestions":
        patch(id, (m) => ({ ...m, options: event.options }));
        set({ options: event.options });
        break;
      case "done": {
        // A backend that only streams tokens still gets spoken and captioned.
        const text = withoutSpokenOrderReference(get().messages.find((m) => m.id === id)?.text ?? "");
        patch(id, (m) => ({ ...m, text }));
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
  const startOrderWatch = (orderId: string) => {
    if (watchingOrders.has(orderId)) return;
    watchingOrders.add(orderId);
    void (async () => {
      try {
        const updates = backendAgentEnabled()
          ? watchBackendOrder(get().profile, orderId, usePrefs.getState().currentTime)
          : api.watchOrder(orderId);
        for await (const update of updates) {
          const previous = get().orders.find((order) => order.id === orderId);
          if (!previous || previous.status === update.status) continue;
          announce(orderEvents({
            ...previous,
            status: update.status,
            timestamps: { ...previous.timestamps, [update.status]: Date.now() },
          }, get().language));
        }
      } catch {
        toast.error("Order tracking paused. Ask me for an update or open Orders to check your meal.");
      } finally {
        watchingOrders.delete(orderId);
      }
    })();
  };
  return {
    user: null,
    sessionLoading: backendAgentEnabled(),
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
    acknowledgedOrders: [],
    acknowledgeOrder: (orderId) => {
      const userId = get().user?.id ?? "guest";
      const nextAcked = [...new Set([...get().acknowledgedOrders, orderId])];
      writeAckedOrders(userId, nextAcked);
      set((state) => {
        const nextActive =
          state.activeOrder?.id === orderId &&
          (state.activeOrder.status === "DELIVERED" || state.activeOrder.status === "CANCELLED")
            ? state.orders.find(
                (o) =>
                  o.id !== orderId &&
                  (o.status !== "DELIVERED" && o.status !== "CANCELLED"
                    ? true
                    : o.status === "DELIVERED" && !nextAcked.includes(o.id)),
              ) ?? null
            : state.activeOrder;
        return { acknowledgedOrders: nextAcked, activeOrder: nextActive };
      });
    },
    regulars: [],
    regularsLoading: false,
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
    orderHistoryRequested: false,
    preferencesPromptOpen: false,
    tourReplayRequested: false,
    login: (user) => {
      set({
        user,
        profile: user.profile ?? { ...defaultProfile },
        sessionLoading: false,
        orders: [],
        activeOrder: null,
        acknowledgedOrders: readAckedOrders(user.id),
        regulars: [],
      });
      void get().loadOrders();
      void get().loadRegulars();
    },
    restoreSession: async () => {
      set({ sessionLoading: true });
      try {
        const user = await api.restoreSession();
        if (user) {
          set({
            user,
            profile: user.profile ?? { ...defaultProfile },
            acknowledgedOrders: readAckedOrders(user.id),
          });
          await get().loadOrders();
          await get().loadRegulars();
        } else {
          set({ user: null, acknowledgedOrders: [] });
        }
      } catch {
        set({ user: null });
      } finally {
        set({ sessionLoading: false });
      }
    },
    loadOrders: async () => {
      try {
        const orders = backendAgentEnabled()
          ? await loadBackendOrders(get().profile)
          : await api.orders();
        const acked = get().acknowledgedOrders;
        const latestActive = orders.find((order) => order.status !== "DELIVERED" && order.status !== "CANCELLED");
        const latestUnreadDelivered = orders.find(
          (order) => order.status === "DELIVERED" && !acked.includes(order.id),
        );
        set((state) => ({
          orders,
          activeOrder:
            latestActive ??
            (state.activeOrder && !acked.includes(state.activeOrder.id) ? state.activeOrder : null) ??
            latestUnreadDelivered ??
            null,
        }));
        for (const order of orders)
          if (order.status !== "DELIVERED" && order.status !== "CANCELLED") startOrderWatch(order.id);
      } catch {
        toast.error("Could not load your order history. Please try again.");
      }
    },
    loadRegulars: async () => {
      set({ regularsLoading: true });
      try {
        set({ regulars: await loadBackendRegulars() });
      } catch {
        toast.error("Could not load your regulars. Please try again.");
      } finally {
        set({ regularsLoading: false });
      }
    },
    saveRegular: async (dishId, quantity = 1, label = "") => {
      try {
        await api.saveRegular(dishId, quantity, label, get().profile);
        await get().loadRegulars();
        toast.success("Added to your regulars.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not save this regular.");
      }
    },
    removeRegular: async (dishId) => {
      try {
        await api.removeRegular(dishId);
        await get().loadRegulars();
        toast.success("Removed from your regulars.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not remove this regular.");
      }
    },
    orderRegulars: async (restaurantId) => {
      try {
        const result = await api.orderRegulars(restaurantId);
        set({ cart: await loadBackendCart(get().profile, usePrefs.getState().currentTime), pending: null, amountSaidFor: null });
        reportSkipped(result);
        if (!result.added.length) {
          if (!result.skipped.length) toast.error("There are no regulars to add for that restaurant.");
          return;
        }
        await get().send("Review my cart");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not build an order from your regulars.");
      }
    },
    clearOrderHistoryRequest: () => set({ orderHistoryRequested: false }),
    openPreferencesPrompt: () => set({ preferencesPromptOpen: true }),
    closePreferencesPrompt: () => set({ preferencesPromptOpen: false }),
    requestTourReplay: () => set({ tourReplayRequested: true }),
    clearTourReplay: () => set({ tourReplayRequested: false }),
    logout: (remote = true) => {
      if (remote) void api.logout().catch(() => undefined);
      api.resetUser?.();
      set({
        user: null,
        sessionLoading: false,
        cart: { items: [], restaurantId: null },
        messages: [],
        pending: null,
        activeOrder: null,
        orders: [],
        regulars: [],
        regularsLoading: false,
        orderHistoryRequested: false,
        preferencesPromptOpen: false,
        tourReplayRequested: false,
        seated: false,
        says: [],
        board: [],
        options: [],
        blockedFlash: null,
      });
    },
    saveProfile: async (profile) => {
      const saved = await api.saveProfile(profile);
      const missingPreferences = missingProfilePreferences(saved);
      set((s) => {
        const items = s.cart.items.filter((i) => !blockedReason(i.dish, saved));
        return {
          profile: saved,
          user: s.user
            ? { ...s.user, profile: saved, preferencesComplete: missingPreferences.length === 0, missingPreferences }
            : s.user,
          pending: null,
          cart: { items, restaurantId: items[0]?.dish.restaurantId ?? null },
        };
      });
      toast.success("Profile updated");
    },
    completeTour: async () => {
      const saved = await api.saveProfile({ ...get().profile, tourCompleted: true });
      const missingPreferences = missingProfilePreferences(saved);
      set((s) => ({
        profile: saved,
        user: s.user
          ? { ...s.user, profile: saved, preferencesComplete: missingPreferences.length === 0, missingPreferences }
          : s.user,
      }));
    },
    finishOnboarding: () => set({ onboarded: true }),
    setDraft: (draft) => set({ draft }),
    setCartOpen: (cartOpen) => set({ cartOpen }),
    setDetail: (detail) => set({ detail }),
    add: (dish, quantity = 1) => {
      const { profile, cart } = get();
      if (!backendAgentEnabled()) {
        const reason = blockedReason(dish, profile);
        if (reason) {
          toast.error(`Blocked: ${reason}`);
          return false;
        }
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
      if (backendAgentEnabled())
        void syncBackendCart(profile, dish.id, quantity, "add").catch((error) =>
          toast.error(error instanceof Error ? error.message : "Could not update the backend cart."),
        );
      return true;
    },
    quantity: (id, q) => {
      const items = get()
        .cart.items.map((i) => (i.dish.id === id ? { ...i, quantity: Math.min(99, q) } : i))
        .filter((i) => i.quantity > 0);
      set({ cart: { items, restaurantId: items[0]?.dish.restaurantId ?? null }, pending: null });
      if (backendAgentEnabled()) {
        void syncBackendCart(get().profile, id, Math.min(20, q), "set")
          .then(() => { if (items.length && !get().busy) void get().send("Review my cart"); })
          .catch((error) => toast.error(error instanceof Error ? error.message : "Could not update the backend cart."));
      } else if (items.length && !get().busy) void get().send("Review my cart");
    },
    replaceCart: () => {
      const r = get().replacement;
      if (r)
        set({
          cart: { restaurantId: r.dish.restaurantId, items: [r] },
          replacement: null,
          pending: null,
        });
      if (r && backendAgentEnabled())
        void syncBackendCart(get().profile, r.dish.id, Math.min(20, r.quantity), "set", true).catch((error) =>
          toast.error(error instanceof Error ? error.message : "Could not replace the backend cart."),
        );
    },
    keepCart: () => set({ replacement: null }),
    sit: () => {
      if (get().seated) return;
      set({ seated: true });
      void get().loadOrders();
      const name = get().user?.name;
      announce(greetingEvents(name && name !== "Food lover" ? name : null));
    },
    send: async (text, heardAt = Date.now()) => {
      const raw = text.trim();
      if (get().busy || !raw) return;
      const language = detectLanguage(raw);
      if (/\b(reorder|order again|order history|previous orders?|what did i order)\b/i.test(raw)) {
        await get().loadOrders();
        const orders = get().orders;
        const userMessage = blank("user", raw);
        const genieMessage = blank(
          "genie",
          orders.length
            ? `I found ${orders.length} recent order${orders.length === 1 ? "" : "s"}. Open your history and choose one to reorder.`
            : "I don't see an earlier order yet. Tell me what you'd like today and I'll help you find it.",
        );
        set((state) => ({
          messages: [...state.messages, userMessage, genieMessage],
          language,
          orderHistoryRequested: orders.length > 0,
        }));
        set((state) => ({ says: [...state.says, {
          id: crypto.randomUUID(), text: genieMessage.text, emotion: "speaking", language,
        }] }));
        return;
      }
      const pending = get().pending;
      // Only a new user utterance, made after the bill was shown, can confirm it.
      const step = pending ? confirmationStep(raw, pending, get().amountSaidFor) : null;
      if (pending && step && !backendAgentEnabled()) {
        if (heardAt < get().pendingShownAt) return;
        set((s) => ({ messages: [...s.messages, blank("user", raw)], draft: "", language }));
        if (step === "place") await get().confirm(false, pending.total > 2000);
        else {
          set({ amountSaidFor: pending.confirmationId });
          announce(highValueEvents(pending, language));
        }
        return;
      }
      const remoteConfirmation = backendAgentEnabled() && !!pending && !!step;
      set({
        ...(remoteConfirmation ? {} : { pending: null, amountSaidFor: null }),
        draft: "", options: [], language,
      });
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
          currentTime: usePrefs.getState().currentTime,
          doItForMe: usePrefs.getState().doItForMe,
          foodPreferences: usePrefs.getState().foodPreferences,
          history,
          conversationId,
        }))
          apply(event, genie.id);
      } catch (error) {
        if (error instanceof HttpRequestError && error.code === "PREFERENCES_INCOMPLETE") {
          const serverMissing = error.details.missingPreferences;
          const missingPreferences = Array.isArray(serverMissing)
            ? serverMissing.filter((value): value is string => typeof value === "string")
            : missingProfilePreferences(get().profile);
          set((s) => ({
            preferencesPromptOpen: true,
            user: s.user ? { ...s.user, preferencesComplete: false, missingPreferences } : s.user,
          }));
          usePrefs.getState().update({ doItForMe: false });
        }
        patch(genie.id, (m) => ({ ...m, error: true }));
        if (import.meta.env["VITE_API_BASE_URL"]) {
          const message = error instanceof Error && error.name !== "TypeError"
            ? error.message
            : "I couldn't reach the chat backend. Check that it is running on port 8787, then try again.";
          apply({ type: "blocked", reason: message }, genie.id);
          apply({ type: "say", text: message, emotion: "apologetic", language, gesture: "scratch_head" }, genie.id);
        } else {
          for (const event of apologyEvents(language)) apply(event, genie.id);
        }
      } finally {
        patch(genie.id, (m) => ({ ...m, streaming: false }));
        set({ busy: false, emotion: "idle" });
      }
    },
    confirm: async (ackOverBudget = false, ackHighValue = false) => {
      if (backendAgentEnabled()) {
        const acknowledgements = [
          ...(ackOverBudget ? ["I acknowledge that the total is over my budget."] : []),
          ...(ackHighValue ? ["I acknowledge that the total is over ₹2,000."] : []),
        ];
        if (acknowledgements.length) await get().send(acknowledgements.join(" "));
        await get().send("Yes, place the order.");
        return;
      }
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
        const order = await api.place(pending, profile, true, ackOverBudget, ackHighValue);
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
        startOrderWatch(order.id);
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
    cancel: async (orderId) => {
      const o = orderId ? get().orders.find((order) => order.id === orderId) : get().activeOrder;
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
    reorder: async (o) => {
      const profile = get().profile;
      if (backendAgentEnabled()) {
        try {
          const result = await api.reorderOrder(o.id);
          const cart = await loadBackendCart(profile, usePrefs.getState().currentTime);
          set({ cart, pending: null, amountSaidFor: null });
          reportSkipped(result);
          if (result.added.length) await get().send("Review my cart");
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not rebuild this order.");
        }
        return;
      }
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
