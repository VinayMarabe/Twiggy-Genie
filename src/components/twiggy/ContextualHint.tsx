import { useEffect, useState } from "react";
import { Lightbulb, X } from "lucide-react";

export type HintId = "favourites" | "cart" | "checkout" | "tracking" | "reorder";

const STORAGE_KEY = "twiggy:contextual-hints:dismissed";
const RESET_EVENT = "twiggy:hints-reset";

const HINTS: Record<HintId, { title: string; body: string }> = {
  favourites: {
    title: "Save your regulars",
    body: "Tap the heart on any dish to save it for quick ordering later.",
  },
  cart: {
    title: "Your order notepad",
    body: "Items here are just notes. Nothing is ordered until you review the bill and confirm.",
  },
  checkout: {
    title: "Review before confirming",
    body: "Check your items, ETA, and budget notes — then tap Confirm or say yes to place.",
  },
  tracking: {
    title: "Live kitchen tracking",
    body: "Tap the kitchen ticket in the header anytime to follow prep and delivery.",
  },
  reorder: {
    title: "Safe reorders",
    body: "Reordering rebuilds your cart and rechecks today’s allergens and restaurant hours.",
  },
};

function readDismissed(): Set<HintId> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed as HintId[]) : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissed(set: Set<HintId>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    // Hints remain usable if storage is unavailable.
  }
}

export function resetContextualHints() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(RESET_EVENT));
  }
}

export function ContextualHint({
  id,
  active = true,
}: {
  id: HintId;
  active?: boolean;
}) {
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed().has(id));

  useEffect(() => {
    const onReset = () => setDismissed(false);
    window.addEventListener(RESET_EVENT, onReset);
    return () => window.removeEventListener(RESET_EVENT, onReset);
  }, []);

  if (!active || dismissed) return null;

  const hint = HINTS[id];
  const dismiss = () => {
    const next = readDismissed();
    next.add(id);
    saveDismissed(next);
    setDismissed(true);
  };

  return (
    <aside className="contextual-hint" role="note" data-hint={id}>
      <Lightbulb size={15} className="contextual-hint-icon" aria-hidden="true" />
      <div className="contextual-hint-text">
        <strong>{hint.title}</strong>
        <span>{hint.body}</span>
      </div>
      <button
        type="button"
        className="icon-button contextual-hint-close"
        aria-label={`Dismiss ${hint.title} tip`}
        onClick={dismiss}
      >
        <X size={14} />
      </button>
    </aside>
  );
}
