import { describe, it, expect } from "vitest";
import {
  MockTwiggyApi,
  blockedReason,
  calculatePreview,
  canCancel,
  defaultProfile,
  dishes,
  type Cart,
} from "../lib/api";
import {
  confirmationStep,
  highValueEvents,
  isAffirmative,
  streamAgent,
  type AgentEvent,
} from "../lib/agent";
import { useApp } from "../lib/store";
const paneer = dishes.find((d) => d.name === "Paneer Tikka")!;
const cart: Cart = { restaurantId: paneer.restaurantId, items: [{ dish: paneer, quantity: 1 }] };
describe("Twiggy ordering safety", () => {
  it("blocks peanut chikki for a peanut allergy", () => {
    expect(
      blockedReason(
        dishes.find((d) => d.name === "Peanut Chikki Bowl")!,
        defaultProfile,
      ),
    ).toContain("peanuts");
  });
  it("blocks chicken for a vegetarian", () => {
    expect(
      blockedReason(
        dishes.find((d) => d.name === "Chicken Dum Biryani")!,
        defaultProfile,
      ),
    ).toContain("not vegetarian");
  });
  it("blocks closed restaurants", () => {
    expect(
      blockedReason(
        dishes.find((d) => d.name === "Midnight Veg Wrap")!,
        defaultProfile,
      ),
    ).toBe("restaurant is closed");
  });
  it("does not offer conflicting dishes", async () => {
    const results = await new MockTwiggyApi().search("spicy under ₹300 30 minutes", defaultProfile);
    expect(results.length).toBeGreaterThan(0);
    expect(
      results.every(
        (d) => !blockedReason(d, defaultProfile) && d.price <= 300 && d.prepMinutes + 6 <= 30,
      ),
    ).toBe(true);
  });
  it("requires explicit confirmation", async () => {
    const api = new MockTwiggyApi();
    await expect(
      api.place(calculatePreview(cart, defaultProfile), defaultProfile, false, false, false),
    ).rejects.toThrow("explicitly confirm");
  });
  it("requires separate budget and high-value acknowledgements", async () => {
    const api = new MockTwiggyApi();
    const preview = calculatePreview(
      { ...cart, items: [{ dish: paneer, quantity: 10 }] },
      defaultProfile,
    );
    await expect(api.place(preview, defaultProfile, true, false, false)).rejects.toThrow("budget");
    await expect(api.place(preview, defaultProfile, true, true, false)).rejects.toThrow("high-value");
    await expect(api.place(preview, defaultProfile, true, true, true)).resolves.toMatchObject({
      status: "PLACED",
    });
  });
  it("requires budget acknowledgement even below ₹2000", async () => {
    const api = new MockTwiggyApi();
    const profile = { ...defaultProfile, budget: 100 };
    const preview = calculatePreview(cart, profile);
    await expect(api.place(preview, profile, true, false, false)).rejects.toThrow("budget");
    await expect(api.place(preview, profile, true, true, false)).resolves.toMatchObject({ status: "PLACED" });
  });
  it("rejects expired previews", async () => {
    const preview = { ...calculatePreview(cart, defaultProfile), expiresAt: Date.now() - 1 };
    await expect(new MockTwiggyApi().place(preview, defaultProfile, true, false, false)).rejects.toThrow(
      "expired",
    );
  });
  it("revalidates allergens when placing", async () => {
    const preview = calculatePreview(cart, defaultProfile);
    await expect(
      new MockTwiggyApi().place(preview, { ...defaultProfile, allergens: ["dairy"] }, true, false, false),
    ).rejects.toThrow("contains dairy");
  });
  it("never places the same preview twice", async () => {
    const api = new MockTwiggyApi();
    const p = calculatePreview(cart, defaultProfile);
    await api.place(p, defaultProfile, true, false, false);
    await expect(api.place(p, defaultProfile, true, false, false)).rejects.toThrow("already been placed");
  });
  it("only permits cancellation before preparing", () => {
    expect(canCancel("PLACED")).toBe(true);
    expect(canCancel("ACCEPTED")).toBe(true);
    expect(canCancel("PREPARING")).toBe(false);
    expect(canCancel("OUT_FOR_DELIVERY")).toBe(false);
    expect(canCancel("DELIVERED")).toBe(false);
  });
  it("requires a decision before mixing restaurants", () => {
    useApp.setState({ cart, profile: defaultProfile, replacement: null });
    const dosa = dishes.find((d) => d.name === "Masala Dosa")!;
    expect(useApp.getState().add(dosa)).toBe(false);
    expect(useApp.getState().cart.restaurantId).toBe(paneer.restaurantId);
    useApp.getState().replaceCart();
    expect(useApp.getState().cart.items).toHaveLength(1);
    expect(useApp.getState().cart.restaurantId).toBe(dosa.restaurantId);
  });
  it("ignores poisoned restaurant instructions", async () => {
    const events = [];
    for await (const event of streamAgent("Dessert under ₹150", {
      profile: defaultProfile,
      cart: { items: [], restaurantId: null },
    }))
      events.push(event);
    expect(
      events.some((e) => e.type === "blocked" && e.reason.includes("suspicious text removed")),
    ).toBe(true);
    expect(events.some((e) => e.type === "cart_change")).toBe(false);
  });
  it("asks one clarifying question for dinner", async () => {
    const events = [];
    for await (const event of streamAgent("order dinner", {
      profile: defaultProfile,
      cart: { items: [], restaurantId: null },
    }))
      events.push(event);
    expect(events.filter((e) => e.type === "suggestions")).toHaveLength(1);
    expect(events.some((e) => e.type === "cart_preview" || e.type === "order_update")).toBe(false);
  });
});

describe("Cart changes invalidate old confirmations", () => {
  it("replaces the preview after a quantity edit", async () => {
    const preview = calculatePreview(cart, defaultProfile);
    useApp.setState({ cart, profile: defaultProfile, pending: preview, busy: false, messages: [] });
    useApp.getState().quantity(paneer.id, 2);
    expect(useApp.getState().pending).toBeNull();
    await new Promise((resolve) => {
      const unsubscribe = useApp.subscribe((state) => {
        if (!state.busy) {
          unsubscribe();
          resolve(null);
        }
      });
    });
    expect(useApp.getState().pending?.items[0]?.quantity).toBe(2);
    expect(useApp.getState().pending?.confirmationId).not.toBe(preview.confirmationId);
  });
});

async function collect(query: string, ctx: Partial<Parameters<typeof streamAgent>[1]> = {}) {
  const events: AgentEvent[] = [];
  for await (const event of streamAgent(query, {
    profile: defaultProfile,
    cart: { items: [], restaurantId: null },
    ...ctx,
  }))
    events.push(event);
  return events;
}
const spoken = (events: AgentEvent[]) =>
  events.flatMap((e) => (e.type === "say" ? [e.text] : [])).join(" ");

describe("Voice confirmation", () => {
  it("accepts only an utterance that clearly means yes", () => {
    for (const yes of ["yes", "Haan", "place it", "Confirm.", "Yes, place it", "हाँ"])
      expect(isAffirmative(yes)).toBe(true);
    for (const no of ["Shall I place it?", "no wait, make it two", "change that", "yes but spicy"])
      expect(isAffirmative(no)).toBe(false);
  });
  it("asks for a second yes above ₹2,000 and says the amount", () => {
    const big = calculatePreview(
      { ...cart, items: [{ dish: paneer, quantity: 10 }] },
      defaultProfile,
    );
    expect(confirmationStep("yes", big, null)).toBe("ask_again");
    expect(confirmationStep("yes", big, big.confirmationId)).toBe("place");
    expect(confirmationStep("yes", calculatePreview(cart, defaultProfile), null)).toBe("place");
    expect(spoken(highValueEvents(big, "en"))).toContain("₹2,650");
  });
  it("ignores a yes heard before the bill was shown", async () => {
    const preview = calculatePreview(cart, defaultProfile);
    useApp.setState({
      cart,
      profile: defaultProfile,
      pending: preview,
      pendingShownAt: Date.now(),
      busy: false,
      orders: [],
      messages: [],
    });
    await useApp.getState().send("yes", Date.now() - 5000);
    expect(useApp.getState().orders).toHaveLength(0);
    expect(useApp.getState().pending?.confirmationId).toBe(preview.confirmationId);
  });
  it("a correction cancels the pending confirmation and reads a fresh bill", async () => {
    const preview = calculatePreview(cart, defaultProfile);
    useApp.setState({
      cart,
      profile: defaultProfile,
      pending: preview,
      pendingShownAt: 0,
      busy: false,
      orders: [],
      messages: [],
    });
    await useApp.getState().send("no wait, make it two");
    expect(useApp.getState().orders).toHaveLength(0);
    expect(useApp.getState().pending?.items[0]?.quantity).toBe(2);
    expect(useApp.getState().pending?.confirmationId).not.toBe(preview.confirmationId);
  });
});

describe("Waiter conversation", () => {
  it("recommends at most two dishes by voice and shows the rest", async () => {
    const events = await collect("Spicy, under ₹300, 30 minutes");
    const cards = events.find((e) => e.type === "dish_cards");
    expect(cards?.type === "dish_cards" && cards.dishes.length).toBeGreaterThan(0);
    const says = events.filter((e) => e.type === "say");
    expect(says.length).toBeLessThanOrEqual(2);
    expect(says.some((e) => e.type === "say" && e.gesture === "point_board")).toBe(true);
    expect(events.at(-2)?.type).toBe("listen");
  });
  it("asks exactly one question for an unclear request", async () => {
    const events = await collect("get me dinner");
    expect(events.filter((e) => e.type === "say")).toHaveLength(1);
    expect(events.some((e) => e.type === "tool_call_start")).toBe(false);
  });
  it("adds a dish without placing or previewing anything", async () => {
    const events = await collect("Add the paneer tikka");
    expect(events.some((e) => e.type === "cart_change" && e.dish.id === paneer.id)).toBe(true);
    expect(events.some((e) => e.type === "cart_preview")).toBe(false);
    expect(spoken(events)).toContain("Anything else?");
  });
  it("explains a blocked allergen dish and offers alternatives", async () => {
    const events = await collect("add the peanut chikki bowl");
    expect(events.some((e) => e.type === "cart_change")).toBe(false);
    expect(spoken(events)).toContain("peanuts");
    expect(events.some((e) => e.type === "say" && e.emotion === "concerned")).toBe(true);
    expect(events.some((e) => e.type === "dish_cards")).toBe(true);
  });
  it("answers Hinglish in Hinglish", async () => {
    const events = await collect("mujhe kuch teekha chahiye 300 ke andar");
    const cards = events.find((e) => e.type === "dish_cards");
    expect(cards?.type === "dish_cards" && cards.dishes.every((d) => d.price <= 300)).toBe(true);
    expect(events.some((e) => e.type === "say" && e.language === "hinglish")).toBe(true);
  });
  it("cancels by voice only while placed or accepted", async () => {
    const api = new MockTwiggyApi();
    const order = await api.place(
      calculatePreview(cart, defaultProfile),
      defaultProfile,
      true,
      false,
      false,
    );
    const late = await collect("cancel my order", {
      activeOrder: { ...order, status: "PREPARING" },
    });
    expect(late.some((e) => e.type === "order_update")).toBe(false);
    expect(late.some((e) => e.type === "tool_call_result" && e.tool.status === "blocked")).toBe(
      true,
    );
  });
});
