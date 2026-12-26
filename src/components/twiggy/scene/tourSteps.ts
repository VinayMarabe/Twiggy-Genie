import { WAITER_NAME } from "@/lib/config";
import type { Emotion } from "@/lib/agent";

export type TourStepMode = "live" | "simulated" | "explanatory";

export type TourDemoKind =
  | "none"
  | "preferences"
  | "dishes"
  | "cart"
  | "regulars"
  | "checkout"
  | "tracking"
  | "orders"
  | "kitchen";

export interface TourStepConfig {
  id: string;
  title: string;
  description: string;
  /** Preferred mode; live steps automatically fall back to simulated/explanatory if target is missing. */
  preferredMode: TourStepMode;
  targets: string[];
  demoKind: TourDemoKind;
  rajuEmotion: Emotion;
  /** Optional hint shown inside the tour card explaining why a demo is shown. */
  fallbackNote?: string;
}

export const TOUR_STEPS: TourStepConfig[] = [
  {
    id: "meet-raju",
    title: `Meet ${WAITER_NAME}`,
    description:
      "Your food companion helps you find a meal, checks your dietary guardrails, and waits for your explicit yes before any order is placed.",
    preferredMode: "live",
    targets: ["welcome"],
    demoKind: "none",
    rajuEmotion: "greeting",
  },
  {
    id: "voice-text",
    title: "Voice and text ordering",
    description:
      "Switch between Voice and Type anytime. Voice uses your microphone; typing works quietly without mic permission.",
    preferredMode: "live",
    targets: ["voice-type", "scene-dock"],
    demoKind: "none",
    rajuEmotion: "listening",
  },
  {
    id: "preferences-safety",
    title: "Food preferences and dietary safety",
    description:
      "Open your account menu to review your diet, allergens, spice level, and budget. Every recommendation and saved dish is checked against these rules.",
    preferredMode: "live",
    targets: ["profile-strip", "scene-header"],
    demoKind: "preferences",
    rajuEmotion: "confirming",
  },
  {
    id: "dish-cards",
    title: "Dish recommendation cards",
    description:
      "When Raju finds matches, dish cards appear beside him with price, spice level, ETA, and allergen safety badges. Below is a simulated preview.",
    preferredMode: "live",
    targets: ["dish-cards"],
    demoKind: "dishes",
    rajuEmotion: "recommending",
    fallbackNote: "Showing a simulated menu board because no dishes are on your table yet.",
  },
  {
    id: "your-cart",
    title: "Your cart",
    description:
      "Your order notepad tracks dishes, quantities, and subtotals as you chat. Adding or editing items here never places an order on its own.",
    preferredMode: "live",
    targets: ["cart-panel", "cart-panel-mobile"],
    demoKind: "cart",
    rajuEmotion: "speaking",
    fallbackNote: "Showing a sample cart preview alongside your live notepad.",
  },
  {
    id: "save-regulars",
    title: "Save your regular dishes",
    description:
      "Tap the heart on any dish or past order to save it to My Regulars. Try the sample heart below — it only updates inside this preview.",
    preferredMode: "live",
    targets: ["regulars-heart"],
    demoKind: "regulars",
    rajuEmotion: "celebrating",
    fallbackNote: "Showing a sample dish card so you can try the heart interaction safely.",
  },
  {
    id: "preview-confirm",
    title: "Preview before confirming",
    description:
      "Before checkout, Raju writes up a paper bill with item totals, fees, ETA, and budget checks. Nothing is ordered until you confirm a fresh preview.",
    preferredMode: "live",
    targets: ["preview-confirm"],
    demoKind: "checkout",
    rajuEmotion: "confirming",
    fallbackNote: "Showing a simulated bill preview — no real order or payment is triggered.",
  },
  {
    id: "track-order",
    title: "Track an order",
    description:
      "Once an order is placed, a live kitchen ticket appears in the header so you can follow preparation through delivery.",
    preferredMode: "live",
    targets: ["order-tracker"],
    demoKind: "tracking",
    rajuEmotion: "celebrating",
    fallbackNote: "Showing a simulated delivery timeline because no order is active right now.",
  },
  {
    id: "orders-reorder",
    title: "Orders and reorder",
    description:
      "Your Orders page stores past meals and your saved regulars. Reordering rebuilds your cart and rechecks today’s allergens and restaurant hours.",
    preferredMode: "simulated",
    targets: ["profile-strip"],
    demoKind: "orders",
    rajuEmotion: "speaking",
  },
  {
    id: "kitchen-notes",
    title: "Kitchen notes and tool activity",
    description:
      "Tap the chef hat icon anytime to inspect every search, menu check, and safety block Raju ran behind the scenes.",
    preferredMode: "live",
    targets: ["kitchen-notes"],
    demoKind: "kitchen",
    rajuEmotion: "thinking",
  },
  {
    id: "finish-explore",
    title: `Finish and explore Twiggy Genie`,
    description:
      "You’re all set! Replay this tour anytime from your account menu, or jump back to any topic below.",
    preferredMode: "explanatory",
    targets: [],
    demoKind: "none",
    rajuEmotion: "greeting",
  },
];

export function resolveTourTarget(targets: string[]): HTMLElement | null {
  if (typeof document === "undefined") return null;
  for (const name of targets) {
    const candidates = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
    const visible = candidates.find((el) => {
      if (el.closest(".adaptive-tour-root")) return false;
      const rects = el.getClientRects();
      if (!rects.length) return false;
      const box = el.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    });
    if (visible) return visible;
  }
  return null;
}
