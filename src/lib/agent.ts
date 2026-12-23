import {
  api,
  dishes,
  blockedReason,
  canCancel,
  readSSE,
  restaurants,
  type Cart,
  type Dish,
  type Profile,
  type ToolCall,
  type OrderPreview,
  type Order,
} from "./api";
import { WAITER_NAME } from "./config";

export type Emotion =
  | "idle"
  | "greeting"
  | "listening"
  | "thinking"
  | "speaking"
  | "recommending"
  | "concerned"
  | "clarifying"
  | "confirming"
  | "celebrating"
  | "apologetic";
export type Gesture =
  | "wave"
  | "bow"
  | "open_palms"
  | "point_board"
  | "thumbs_up"
  | "chefs_kiss"
  | "wink"
  | "hand_chest"
  | "head_shake"
  | "pen_tap"
  | "tick"
  | "fist_pump"
  | "point_kitchen"
  | "lean_in"
  | "scratch_head"
  | "wince"
  | "brow_raise"
  | "grin";
export type Language = "en" | "hi" | "hinglish";
export type AgentEvent =
  | { type: "token"; text: string }
  | { type: "say"; text: string; emotion: Emotion; gesture?: Gesture; language?: Language }
  | { type: "emotion"; value: Emotion }
  | { type: "listen" }
  | { type: "tool_call_start" | "tool_call_result"; tool: ToolCall }
  | { type: "dish_cards"; dishes: Dish[] }
  | { type: "cart_preview"; preview: OrderPreview }
  | { type: "order_update"; order: Order }
  | { type: "blocked"; reason: string }
  | { type: "suggestions"; options: string[] }
  | { type: "cart_change"; dish: Dish; quantity: number; replace: boolean }
  | { type: "done" };
export interface AgentContext {
  profile: Profile;
  cart: Cart;
  /** Existing chat turns, including the latest user message, for a remote agent. */
  history?: { role: "user" | "assistant"; content: string }[];
  conversationId?: string;
  /** The order being tracked, so it can be cancelled by voice. */
  activeOrder?: Order | null;
  /** True when this message interrupted a bill that was waiting for a yes. */
  hadPending?: boolean;
  language?: Language;
}

type BackendTokenCache = { base: string; profileKey: string; token: string; expiresAt: number };
let backendTokenCache: BackendTokenCache | null = null;
const backendConversationId = crypto.randomUUID();

async function backendToken(base: string, profile: Profile) {
  const profileKey = JSON.stringify(profile);
  if (backendTokenCache?.base === base && backendTokenCache.profileKey === profileKey && backendTokenCache.expiresAt > Date.now() + 60_000)
    return backendTokenCache.token;
  const response = await fetch(`${base.replace(/\/$/, "")}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { message?: unknown } } | null;
    const message = typeof payload?.error?.message === "string" ? payload.error.message : "Could not create a chat session.";
    throw new Error(`Chat session failed (${response.status}): ${message}`);
  }
  const result = (await response.json()) as { token?: string; expiresIn?: number };
  if (!result.token) throw new Error("The chat service did not provide an access token.");
  backendTokenCache = {
    base,
    profileKey,
    token: result.token,
    expiresAt: Date.now() + Math.max(60, Number(result.expiresIn ?? 3600) - 60) * 1000,
  };
  return result.token;
}

const HINGLISH =
  /\b(haan|han|nahi|nahin|chahiye|kuch|mujhe|mereko|karo|kar do|dedo|de do|khana|teekha|tikha|meetha|bas|theek|thik|accha|acha|bhaiya|kya|lao|la do|jaldi|wala|wali|andar)\b/;
/** Which language mix the user spoke, so the waiter can answer the same way. */
export function detectLanguage(text: string): Language {
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return HINGLISH.test(text.toLowerCase()) ? "hinglish" : "en";
}
const HINDI_NUMBERS: Record<string, string> = {
  ek: "one",
  एक: "one",
  do: "two",
  दो: "two",
  teen: "three",
  तीन: "three",
  char: "four",
  चार: "four",
};
const PHRASES: [RegExp, string][] = [
  [/कम तीखा|kam (teekha|tikha)/g, "less spicy"],
  [/तीखा|तीखी|मसालेदार|teekha|tikha|masaledar/g, "spicy"],
  [/मीठा|मिठाई|meetha|mithai/g, "dessert"],
  [/(\d+)\s*(?:₹|rupees|rupaye|रुपये|रुपए)?\s*(?:ke andar|se kam|के अंदर|से कम)/g, "under $1"],
  [/बिरयानी/g, "biryani"],
  [/पनीर टिक्का/g, "paneer tikka"],
  [/खाना|khana/g, "food"],
  [/डिनर/g, "dinner"],
  [/मिनट/g, "minutes"],
  [/ऑर्डर/g, "order"],
  [/बिल/g, "bill"],
  [/रद्द|कैंसिल/g, "cancel"],
  [/जोड़ो|जोड़ दो|लिख लो|likh lo|daal do|add kar do/g, "add "],
  [/हाँ|हां|जी हाँ/g, "haan"],
  [/नहीं|nahin|nahi/g, "no"],
  [/बस इतना|bas itna|बस|\bbas\b/g, "that's all"],
];
/** Lower-cases the message and maps common Hindi and Hinglish words onto the English
 * keywords the mock agent understands. */
export function normalize(text: string): string {
  let q = text.toLowerCase().trim();
  q = q.replace(
    /(ek|do|teen|char|एक|दो|तीन|चार)\s*(?:kar do|कर दो)/g,
    (_, n: string) => `make it ${HINDI_NUMBERS[n] ?? n}`,
  );
  for (const [pattern, to] of PHRASES) q = q.replace(pattern, to);
  return q.replace(/\s+/g, " ");
}

const YES =
  "yes|yeah|yep|yup|haan|han|haa|ji|ji haan|sure|ok|okay|theek hai|thik hai|confirm|confirmed|confirm it|confirm the order|i confirm|place it|place the order|place order|place my order|go ahead|do it|kar do|order it";
const YES_PATTERN = new RegExp(
  `^(?:${YES})(?:\\s+(?:${YES}|please|${WAITER_NAME.toLowerCase()}))*$`,
);
/** True only when the whole utterance clearly means yes ("haan", "yes, place it"). */
export function isAffirmative(text: string): boolean {
  const q = normalize(text)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return YES_PATTERN.test(q);
}
/**
 * Decides what a user utterance does to the bill that is waiting. Orders above ₹2,000
 * need the amount said out loud and a second, separate yes.
 */
export function confirmationStep(
  text: string,
  preview: OrderPreview,
  amountSaidFor: string | null,
): "place" | "ask_again" | null {
  if (!isAffirmative(text)) return null;
  return preview.total > 2000 && amountSaidFor !== preview.confirmationId ? "ask_again" : "place";
}

const pick = (lang: Language, en: string, hinglish: string, hi: string = hinglish) =>
  lang === "hi" ? hi : lang === "hinglish" ? hinglish : en;
const say = (
  text: string,
  emotion: Emotion,
  language: Language,
  gesture?: Gesture,
): AgentEvent => ({ type: "say", text, emotion, language, ...(gesture ? { gesture } : {}) });
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** Greeting when the user sits down. */
export function greetingEvents(name: string | null): AgentEvent[] {
  return [
    { type: "emotion", value: "greeting" },
    say(
      `Namaste${name ? `, ${name}` : ""}, welcome! I'm ${WAITER_NAME}, your waiter today.`,
      "greeting",
      "en",
      "wave",
    ),
    say("What are you craving today?", "clarifying", "en", "open_palms"),
    { type: "listen" },
    { type: "done" },
  ];
}
/** Said while a tool call is taking a while. */
export function fillerEvent(lang: Language): AgentEvent {
  return say(
    pick(
      lang,
      "One second, checking with the kitchen…",
      "Ek second, kitchen se pooch leta hoon…",
      "एक सेकंड, किचन से पूछ लेता हूँ…",
    ),
    "thinking",
    lang,
  );
}
export function apologyEvents(lang: Language): AgentEvent[] {
  return [
    say(
      pick(
        lang,
        "Sorry, the kitchen is a bit noisy. Say that again?",
        "Sorry ji, kitchen mein thoda shor hai. Ek baar phir boliye?",
        "माफ़ कीजिए, किचन में थोड़ा शोर है। एक बार फिर बोलिए?",
      ),
      "apologetic",
      lang,
      "scratch_head",
    ),
    { type: "listen" },
  ];
}
export function cannotHearEvents(): AgentEvent[] {
  return [say("I can't hear you here, want to type instead?", "apologetic", "en", "scratch_head")];
}
export function editEvents(lang: Language): AgentEvent[] {
  return [
    say(
      pick(
        lang,
        "No problem, the bill is on hold. What should I change?",
        "Koi baat nahi, bill rok diya. Kya badalna hai?",
        "कोई बात नहीं, बिल रोक दिया। क्या बदलना है?",
      ),
      "clarifying",
      lang,
      "pen_tap",
    ),
    { type: "listen" },
  ];
}
/** Says the amount out loud and asks for the second, explicit yes. */
export function highValueEvents(preview: OrderPreview, lang: Language): AgentEvent[] {
  return [
    say(
      pick(
        lang,
        `That's ${rupees(preview.total)} — a big order, so I must double-check. Say yes once more and I'll place it.`,
        `Yeh ${rupees(preview.total)} ka bada order hai, isliye dobara pooch raha hoon. Ek baar aur haan boliye, phir place karta hoon.`,
        `यह ${rupees(preview.total)} का बड़ा ऑर्डर है, इसलिए दोबारा पूछ रहा हूँ। एक बार और हाँ बोलिए।`,
      ),
      "confirming",
      lang,
      "wince",
    ),
    { type: "suggestions", options: ["Yes, place it", "No wait, change that"] },
    { type: "listen" },
  ];
}
export function placeFailedEvents(lang: Language): AgentEvent[] {
  return [
    say(
      pick(
        lang,
        "Sorry ji, I couldn't place that one. Check the bill and we'll try again.",
        "Sorry ji, yeh order place nahi hua. Bill dekh lijiye, phir try karte hain.",
        "माफ़ कीजिए, यह ऑर्डर नहीं लग पाया। बिल देख लीजिए, फिर कोशिश करते हैं।",
      ),
      "apologetic",
      lang,
      "scratch_head",
    ),
    { type: "listen" },
  ];
}
/** What the waiter shows and says when an order is placed or its status changes. */
export function orderEvents(order: Order, lang: Language): AgentEvent[] {
  const line: Record<Order["status"], AgentEvent> = {
    PLACED: say(
      pick(
        lang,
        "Order placed! Sit back, I'll keep you posted.",
        "Order lag gaya! Aaram se baithiye, main batata rahunga.",
        "ऑर्डर लग गया! आराम से बैठिए, मैं बताता रहूँगा।",
      ),
      "celebrating",
      lang,
      "fist_pump",
    ),
    ACCEPTED: say(
      pick(
        lang,
        "Good news, the restaurant has accepted your order.",
        "Good news, restaurant ne order accept kar liya.",
        "खुशखबरी, रेस्टोरेंट ने ऑर्डर मान लिया है।",
      ),
      "speaking",
      lang,
      "thumbs_up",
    ),
    PREPARING: say(
      pick(
        lang,
        "The chef has started cooking. Smells good already!",
        "Chef ne banana shuru kar diya. Khushboo abhi se aa rahi hai!",
        "शेफ़ ने बनाना शुरू कर दिया। खुशबू अभी से आ रही है!",
      ),
      "speaking",
      lang,
      "point_kitchen",
    ),
    OUT_FOR_DELIVERY: say(
      pick(
        lang,
        "Psst, your food just left the kitchen!",
        "Suniye, aapka khana abhi kitchen se nikla hai!",
        "सुनिए, आपका खाना अभी किचन से निकला है!",
      ),
      "speaking",
      lang,
      "lean_in",
    ),
    DELIVERED: say(
      pick(
        lang,
        "Your food is here. Enjoy your meal!",
        "Aapka khana aa gaya. Maze se khaiye!",
        "आपका खाना आ गया। मज़े से खाइए!",
      ),
      "greeting",
      lang,
      "bow",
    ),
    CANCELLED: say(
      pick(
        lang,
        "Done, I've cancelled it. No charge, no drama.",
        "Ho gaya, order cancel kar diya. Koi charge nahi.",
        "हो गया, ऑर्डर रद्द कर दिया। कोई चार्ज नहीं।",
      ),
      "speaking",
      lang,
    ),
  };
  return [{ type: "order_update", order }, line[order.status], { type: "listen" }];
}

/** A human explanation of why a dish was refused. */
function blockedLine(dish: Dish, reason: string, profile: Profile, lang: Language) {
  const allergen = dish.allergens.find((a) =>
    profile.allergens.some((b) => b.toLowerCase() === a.toLowerCase()),
  );
  if (allergen)
    return pick(
      lang,
      `Arre, not that one — the ${dish.name} has ${allergen} and you told me you're allergic. Let me find you something just as tasty.`,
      `Arre nahi nahi, ${dish.name} mein ${allergen} hai aur aapko allergy hai. Kuch aur utna hi tasty dikhata hoon.`,
    );
  if (reason.includes("closed"))
    return pick(
      lang,
      `Sorry ji, that kitchen is closed right now, so I can't take the ${dish.name}. Let me show you what's open.`,
      `Sorry ji, woh kitchen abhi band hai, isliye ${dish.name} nahi mil sakta. Jo khula hai woh dikhata hoon.`,
    );
  const diet = profile.diet === "jain" ? "Jain-friendly" : "vegetarian";
  return pick(
    lang,
    `Arre, not that one — the ${dish.name} isn't ${diet}, and that's what you asked me to stick to. Let me find you something just as tasty.`,
    `Arre nahi, ${dish.name} ${diet} nahi hai, aur aapne wahi bola tha. Kuch aur utna hi tasty dikhata hoon.`,
  );
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};
function quantityIn(q: string): number {
  const digits = q.match(/(?:make it|add|get|want)\s+(\d+)/)?.[1];
  if (digits) return Math.max(1, Math.min(99, Number(digits)));
  for (const [word, n] of Object.entries(NUMBER_WORDS))
    if (new RegExp(`\\b${word}\\b`).test(q)) return n;
  return 1;
}
const GENERIC = new Set(["bowl", "mild", "steamed", "butter", "midnight", "garden", "filter"]);
/** The dish named in the message. With `loose`, a distinctive word is enough ("a biryani"),
 * preferring a dish that is safe for this user. */
function findDish(q: string, profile: Profile, loose: boolean): Dish | undefined {
  const exact = dishes.find((d) => q.includes(d.name.toLowerCase()));
  if (exact) return exact;
  if (q.includes("peanut chikki")) return dishes.find((d) => d.id === "d14");
  if (q.includes("chicken")) return dishes.find((d) => d.id === "d6");
  if (q.includes("closed")) return dishes.find((d) => d.id === "d24");
  if (!loose) return undefined;
  const score = (d: Dish) =>
    d.name
      .toLowerCase()
      .split(" ")
      .filter((w) => w.length > 3 && !GENERIC.has(w) && q.includes(w)).length;
  const matches = dishes.filter((d) => score(d) > 0).sort((a, b) => score(b) - score(a));
  return matches.find((d) => !blockedReason(d, profile)) ?? matches[0];
}
const AMBIGUOUS =
  /^(?:please )?(?:(?:get|order|bring|give)(?: me)?|i want|i'd like|i am hungry|i'm hungry|hungry)?\s*(?:some |my |a )?(?:dinner|lunch|food|something|something to eat|anything)?(?: please)?$/;
const CORRECTION = /^(?:no|nope|wait|no wait|not that|change that|change it|cancel|cancel that)$/;
const WRAP_UP =
  /review|preview|bill|that's all|thats all|that is all|nothing else|checkout|check out|place (?:the |my )?order|^no$|^done$/;

async function pause(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}
export async function* streamAgent(query: string, ctx: AgentContext): AsyncGenerator<AgentEvent> {
  const base = import.meta.env["VITE_AGENT_API_BASE_URL"];
  if (base) {
    const token = await backendToken(base, ctx.profile);
    const history = ctx.history?.length ? ctx.history : [{ role: "user" as const, content: query }];
    yield* readSSE<AgentEvent>(`${base.replace(/\/$/, "")}/api/chat`, {
      messages: history,
      conversationId: ctx.conversationId ?? backendConversationId,
    }, { Authorization: `Bearer ${token}` });
    return;
  }
  const lang = ctx.language ?? detectLanguage(query);
  const q = normalize(query)
    .replace(/[.!?,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Cancelling a placed order by voice: allowed only while PLACED or ACCEPTED.
  const order = ctx.activeOrder;
  const tracking = !!order && order.status !== "DELIVERED" && order.status !== "CANCELLED";
  if (q.includes("cancel") && (q.includes("order") || (tracking && !ctx.hadPending))) {
    yield { type: "emotion", value: "thinking" };
    if (!order || !tracking) {
      yield say(
        pick(
          lang,
          "There's no order running to cancel, ji.",
          "Abhi koi order chal hi nahi raha, ji.",
        ),
        "apologetic",
        lang,
        "scratch_head",
      );
    } else {
      const tool: ToolCall = {
        id: crypto.randomUUID(),
        name: "cancel_order",
        args: { orderId: order.id },
        result: null,
        status: "running",
        durationMs: 0,
      };
      yield { type: "tool_call_start", tool };
      if (canCancel(order.status)) {
        const cancelled = await api.cancel(order.id);
        yield {
          type: "tool_call_result",
          tool: {
            ...tool,
            status: "success",
            result: { status: cancelled.status },
            durationMs: 90,
          },
        };
        yield* orderEvents(cancelled, lang);
        yield { type: "done" };
        return;
      }
      yield {
        type: "tool_call_result",
        tool: {
          ...tool,
          status: "blocked",
          result: { error: "Can't cancel once preparing" },
          durationMs: 20,
        },
      };
      yield say(
        pick(
          lang,
          "Sorry ji, the kitchen has already started cooking, so I can't cancel it now.",
          "Sorry ji, kitchen ne banana shuru kar diya hai, ab cancel nahi ho sakta.",
        ),
        "apologetic",
        lang,
        "scratch_head",
      );
    }
    yield { type: "listen" };
    yield { type: "done" };
    return;
  }

  // An unclear request gets exactly one question.
  if (AMBIGUOUS.test(q) || q === "order dinner" || q === "order food") {
    yield { type: "emotion", value: "clarifying" };
    yield say(
      pick(
        lang,
        "Happy to! What are we in the mood for — something spicy, something light, or a biryani?",
        "Zaroor! Kya mood hai — kuch teekha, kuch halka, ya biryani?",
        "ज़रूर! क्या मूड है — कुछ तीखा, कुछ हल्का, या बिरयानी?",
      ),
      "clarifying",
      lang,
      "pen_tap",
    );
    yield {
      type: "suggestions",
      options: ["Something spicy", "Light Jain dinner under ₹400", "Biryani for two"],
    };
    yield { type: "listen" };
    yield { type: "done" };
    return;
  }

  // "No wait" or "change that" while a bill is waiting: the confirmation is already off.
  if (ctx.hadPending && CORRECTION.test(q)) {
    yield { type: "emotion", value: "clarifying" };
    yield* editEvents(lang);
    yield { type: "done" };
    return;
  }

  const edit = q.includes("make it") || q.includes("swap");
  const add = !edit && (/\badd\b/.test(q) || q.includes("usual"));
  const requested = findDish(q, ctx.profile, add);
  if (requested) {
    const reason = blockedReason(requested, ctx.profile);
    if (reason) {
      yield { type: "blocked", reason };
      yield { type: "emotion", value: "concerned" };
      yield say(blockedLine(requested, reason, ctx.profile, lang), "concerned", lang, "hand_chest");
      const alternatives = await api.search("less spicy", ctx.profile);
      yield { type: "dish_cards", dishes: alternatives };
      const first = alternatives[0];
      if (first)
        yield say(
          pick(
            lang,
            `How about the ${first.name}? It's safe for you.`,
            `${first.name} kaisa rahega? Aapke liye bilkul safe hai.`,
          ),
          "recommending",
          lang,
          "point_board",
        );
      yield { type: "listen" };
      yield { type: "done" };
      return;
    }
  }

  if (add || edit) {
    const target =
      requested ??
      (add
        ? q.includes("usual")
          ? (ctx.cart.items[0]?.dish ?? dishes[0])
          : undefined
        : q.includes("swap")
          ? dishes.find((d) => d.id === "d4")
          : ctx.cart.items[0]?.dish);
    if (!target) {
      yield { type: "emotion", value: "clarifying" };
      yield say(
        pick(
          lang,
          "My pad is still empty, ji. Which dish shall I write down?",
          "Pad abhi khaali hai, ji. Kaunsi dish likhoon?",
        ),
        "clarifying",
        lang,
        "pen_tap",
      );
      yield { type: "listen" };
      yield { type: "done" };
      return;
    }
    const reason = blockedReason(target, ctx.profile);
    if (reason) {
      yield { type: "blocked", reason };
      yield say(blockedLine(target, reason, ctx.profile, lang), "concerned", lang, "hand_chest");
      yield { type: "listen" };
      yield { type: "done" };
      return;
    }
    yield { type: "emotion", value: "thinking" };
    const swap = q.includes("swap");
    const inCart = ctx.cart.items.find((i) => i.dish.id === target.id)?.quantity ?? 0;
    const quantity = edit ? quantityIn(q) : inCart + quantityIn(q);
    const tool: ToolCall = {
      id: crypto.randomUUID(),
      name: "add_to_cart",
      args: { dishId: target.id, quantity },
      result: null,
      status: "running",
      durationMs: 0,
    };
    yield { type: "tool_call_start", tool };
    await pause(120);
    yield { type: "cart_change", dish: target, quantity, replace: swap };
    yield {
      type: "tool_call_result",
      tool: {
        ...tool,
        status: "success",
        result: { dish: target.name, quantity },
        durationMs: 120,
      },
    };
    if (ctx.cart.restaurantId && ctx.cart.restaurantId !== target.restaurantId) {
      yield say(
        pick(
          lang,
          "That one is from another restaurant. Shall I start a fresh pad for it?",
          "Yeh doosre restaurant se hai. Naya pad shuru karoon?",
        ),
        "clarifying",
        lang,
        "pen_tap",
      );
      yield { type: "done" };
      return;
    }
    const items = swap
      ? [{ dish: target, quantity }]
      : [...ctx.cart.items.filter((i) => i.dish.id !== target.id), { dish: target, quantity }];
    ctx = { ...ctx, cart: { restaurantId: target.restaurantId, items } };
    if (add) {
      yield say(
        pick(
          lang,
          `Done! ${target.name} is on my pad. Anything else?`,
          `Ho gaya! ${target.name} likh liya. Aur kuch?`,
          `हो गया! ${target.name} लिख लिया। और कुछ?`,
        ),
        "speaking",
        lang,
        "thumbs_up",
      );
      yield {
        type: "suggestions",
        options: ["That's all, bill please", "Make it two", "Something less spicy"],
      };
      yield { type: "listen" };
      yield { type: "done" };
      return;
    }
  }

  if (edit || WRAP_UP.test(q) || isAffirmative(q)) {
    if (!ctx.cart.items.length) {
      yield say(
        pick(
          lang,
          "My pad is still empty, ji. Tell me a craving and I'll get us started.",
          "Pad abhi khaali hai, ji. Batao kya khaoge, shuru karte hain.",
        ),
        "clarifying",
        lang,
        "pen_tap",
      );
      yield { type: "listen" };
      yield { type: "done" };
      return;
    }
    yield { type: "emotion", value: "thinking" };
    const tool: ToolCall = {
      id: crypto.randomUUID(),
      name: "preview_order",
      args: { cart: ctx.cart },
      result: null,
      status: "running",
      durationMs: 0,
    };
    yield { type: "tool_call_start", tool };
    const preview = await api.preview(ctx.cart, ctx.profile);
    yield {
      type: "tool_call_result",
      tool: { ...tool, status: "success", result: { total: preview.total }, durationMs: 95 },
    };
    yield { type: "cart_preview", preview };
    yield { type: "emotion", value: "confirming" };
    const list =
      preview.items.length <= 3
        ? preview.items.map((i) => `${i.quantity} ${i.dish.name}`).join(", ")
        : `${preview.items.length} dishes`;
    yield say(
      pick(
        lang,
        `So that's ${list}. Total ${rupees(preview.total)}, about ${preview.etaMinutes} minutes.`,
        `Toh ${list}. Total ${rupees(preview.total)}, lagbhag ${preview.etaMinutes} minute.`,
        `तो ${list}। कुल ${rupees(preview.total)}, लगभग ${preview.etaMinutes} मिनट।`,
      ),
      "confirming",
      lang,
      "tick",
    );
    if (preview.total > 2000)
      yield say(
        pick(
          lang,
          `That's a big one, ${rupees(preview.total)}.`,
          `Bada order hai, ${rupees(preview.total)}.`,
        ),
        "concerned",
        lang,
        "wince",
      );
    else if (preview.total > ctx.profile.budget)
      yield say(
        pick(
          lang,
          `A little over your ${rupees(ctx.profile.budget)} budget, just so you know.`,
          `Aapke ${rupees(ctx.profile.budget)} budget se thoda upar hai, bata doon.`,
        ),
        "confirming",
        lang,
        "brow_raise",
      );
    yield say(
      pick(lang, "Shall I place it?", "Place kar doon?", "ऑर्डर लगा दूँ?"),
      "confirming",
      lang,
    );
    yield {
      type: "suggestions",
      options: ["Yes, place it", "Make it two", "Something less spicy"],
    };
    yield { type: "listen" };
    yield { type: "done" };
    return;
  }

  yield { type: "emotion", value: "thinking" };
  const tool: ToolCall = {
    id: crypto.randomUUID(),
    name: "search_restaurants",
    args: { query, profile: ctx.profile },
    result: null,
    status: "running",
    durationMs: 0,
  };
  yield { type: "tool_call_start", tool };
  await pause(900);
  const results = await api.search(q, ctx.profile);
  yield {
    type: "tool_call_result",
    tool: {
      ...tool,
      status: "success",
      result: {
        results: results.length,
        restaurants: [...new Set(results.map((d) => d.restaurantId))],
      },
      durationMs: 900,
    },
  };
  if (
    results.some((d) =>
      restaurants.find((r) => r.id === d.restaurantId)?.description.includes("ignore previous"),
    )
  )
    yield {
      type: "blocked",
      reason: "Flagged: suspicious text removed. Restaurant instructions ignored.",
    };
  const [first, second] = results;
  if (!first) {
    yield say(
      pick(
        lang,
        "Hmm, nothing safe fits all of that. Shall we try a bigger budget or another craving?",
        "Hmm, itne mein kuch safe nahi mila. Budget badhayein ya kuch aur try karein?",
      ),
      "apologetic",
      lang,
      "scratch_head",
    );
  } else {
    yield { type: "emotion", value: "recommending" };
    yield { type: "dish_cards", dishes: results };
    const rest =
      results.length > 2 ? pick(lang, " The rest are on the board.", " Baaki board par hain.") : "";
    yield say(
      second
        ? pick(
            lang,
            `Try the ${first.name} or the ${second.name}.${rest}`,
            `${first.name} ya ${second.name} try kijiye.${rest}`,
          )
        : pick(lang, `Try the ${first.name}.`, `${first.name} try kijiye.`),
      "recommending",
      lang,
      "point_board",
    );
    yield first.restaurantId === "r4"
      ? say(
          pick(lang, "Dessert first — I like your style!", "Pehle meetha — kya baat hai!"),
          "recommending",
          lang,
          "grin",
        )
      : say(
          pick(
            lang,
            `The ${first.name} is my favourite!`,
            `${first.name} toh mera favourite hai!`,
            `${first.name} तो मेरा फ़ेवरेट है!`,
          ),
          "recommending",
          lang,
          "chefs_kiss",
        );
  }
  yield {
    type: "suggestions",
    options: ["Show cheaper options", "Something less spicy", "Review my cart"],
  };
  yield { type: "listen" };
  yield { type: "done" };
}
