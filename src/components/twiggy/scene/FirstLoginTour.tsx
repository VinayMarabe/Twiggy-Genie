import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WAITER_NAME } from "@/lib/config";
import { TourChecklist, TourPreview } from "./TourPreview";

const steps = [
  {
    title: `Meet ${WAITER_NAME}`,
    description: "Your food companion helps you find a meal, checks your guardrails, and waits for your choice before any order is placed.",
    targets: ["welcome"],
  },
  {
    title: "Voice or text ordering",
    description: "Use the voice and text switch whenever you like. Voice needs microphone permission; typing works without it.",
    targets: ["voice-type"],
    fallbacks: ["scene-dock"],
  },
  {
    title: "Preferences and food safety",
    description: "Open your account menu to review your profile. Preferences help filter real recommendations and are checked again when saved dishes are used.",
    targets: ["profile-strip"],
    fallbacks: ["scene-header"],
  },
  {
    title: "Dish recommendations",
    description: "Real dish cards show price, spice, rating, and allergen information. The cards below are sample-only and cannot add food to your order.",
    targets: ["tour-dishes-preview"],
  },
  {
    title: "Your cart",
    description: "The notepad keeps track of your real choices. This illustrative cart is separate and leaves your actual cart untouched.",
    targets: ["tour-cart-preview"],
  },
  {
    title: "Save your regulars",
    description: "A heart saves a dish for next time. Try the sample heart; it changes only inside this preview and is discarded when the tour closes.",
    targets: ["tour-heart-preview"],
  },
  {
    title: "Review before confirming",
    description: "A real checkout shows its bill first. Nothing is ordered until you confirm a fresh preview with a new explicit yes.",
    targets: ["tour-checkout-preview"],
  },
  {
    title: "Track an order",
    description: "After a real order, follow its progress from the kitchen to delivery. This timeline is only an illustration.",
    targets: ["tour-tracking-preview"],
  },
  {
    title: "Orders and reorder",
    description: "The account menu opens your order history. Reorder rebuilds your cart and checks current diet, allergens, and restaurant availability again.",
    targets: ["tour-orders-preview"],
    fallbacks: ["profile-strip"],
  },
  {
    title: "Kitchen activity and transparency",
    description: "Kitchen notes explain tool activity and safety blocks. The example below is fixed preview data; it makes no API calls.",
    targets: ["tour-kitchen-preview"],
  },
  {
    title: `Meet ${WAITER_NAME} again`,
    description: "That’s the tour. Replay it from your account menu whenever you want, or review any topic below. Do it for me can build a safe preview after your preferences are complete; it still waits for your later yes.",
    targets: ["scene-header"],
    fallbacks: ["scene-dock"],
  },
];

type TourProgress = { step: number; visited: number[] };
const progressKey = (userKey: string) => `twiggy:tour-progress:${userKey}`;

function readProgress(userKey: string): TourProgress {
  try {
    const raw = sessionStorage.getItem(progressKey(userKey));
    if (!raw) return { step: 0, visited: [0] };
    const parsed = JSON.parse(raw) as Partial<TourProgress>;
    const step = Number.isInteger(parsed.step) ? Math.min(steps.length - 1, Math.max(0, parsed.step!)) : 0;
    const visited = Array.isArray(parsed.visited)
      ? [...new Set(parsed.visited.filter((value): value is number => Number.isInteger(value) && value >= 0 && value < steps.length))]
      : [];
    return { step, visited: [...new Set([...visited, step])] };
  } catch {
    return { step: 0, visited: [0] };
  }
}

function saveProgress(userKey: string, progress: TourProgress) {
  try {
    sessionStorage.setItem(progressKey(userKey), JSON.stringify(progress));
  } catch {
    // The tour remains usable when session storage is unavailable.
  }
}

function clearProgress(userKey: string) {
  try {
    sessionStorage.removeItem(progressKey(userKey));
  } catch {
    // Completion must not depend on browser storage.
  }
}

export function FirstLoginTour({
  open,
  userKey,
  onOpenChange,
  onComplete,
}: {
  open: boolean;
  userKey: string;
  onOpenChange: (open: boolean) => void;
  onComplete: () => Promise<void>;
}) {
  const [progress, setProgress] = useState<TourProgress & { userKey: string }>(() => ({
    ...readProgress(userKey),
    userKey,
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const savingRef = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const currentProgress = progress.userKey === userKey ? progress : { ...readProgress(userKey), userKey };
  const step = currentProgress.step;
  const current = steps[step]!;

  useEffect(() => {
    if (progress.userKey !== userKey) setProgress({ ...readProgress(userKey), userKey });
  }, [progress.userKey, userKey]);

  useEffect(() => {
    if (!open || progress.userKey !== userKey) return;
    saveProgress(userKey, progress);
  }, [open, progress, userKey]);

  useEffect(() => {
    if (!open) return;
    setError("");
    titleRef.current?.focus();
    const target = [...(current.targets ?? []), ...(current.fallbacks ?? [])]
      .flatMap((name) => Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)))
      .find((element) => element.getClientRects().length > 0);
    if (!target) return;
    target.classList.add("tour-highlight");
    target.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "center",
      inline: "nearest",
    });
    return () => target.classList.remove("tour-highlight");
  }, [current, open]);

  const goToStep = (nextStep: number) => {
    const step = Math.min(steps.length - 1, Math.max(0, nextStep));
    setProgress((previous) => ({
      userKey,
      step,
      visited: [...new Set([...(previous.userKey === userKey ? previous.visited : []), step])],
    }));
  };

  const restart = () => setProgress({ userKey, step: 0, visited: [0] });

  const pause = () => {
    saveProgress(userKey, currentProgress);
    onOpenChange(false);
  };

  const complete = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      await onComplete();
      clearProgress(userKey);
      setProgress({ userKey, step: 0, visited: [0] });
      onOpenChange(false);
    } catch (completionError) {
      setError(completionError instanceof Error ? completionError.message : "Could not save your tour progress. Please try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) onOpenChange(true);
        else pause();
      }}
    >
      <DialogContent className="tour-dialog-content">
        <p className="eyebrow" aria-live="polite">Step {step + 1} of {steps.length}</p>
        <DialogTitle ref={titleRef} tabIndex={-1}>{current.title}</DialogTitle>
        <DialogDescription>{current.description}</DialogDescription>
        <TourPreview step={step} />
        {step === steps.length - 1 && (
          <TourChecklist visited={currentProgress.visited} onReview={goToStep} />
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="tour-actions">
          <button type="button" className="text-button" onClick={restart} disabled={saving || step === 0}>
            Restart
          </button>
          <button type="button" className="secondary" onClick={() => void complete()} disabled={saving}>
            Skip tour
          </button>
          <div>
            <button
              type="button"
              className="secondary"
              onClick={() => goToStep(step - 1)}
              disabled={saving || step === 0}
            >
              Back
            </button>
            {step < steps.length - 1 ? (
              <>
                <button type="button" className="secondary tour-save-exit" onClick={pause} disabled={saving}>
                  Save &amp; exit
                </button>
                <button type="button" className="primary" onClick={() => goToStep(step + 1)} disabled={saving}>
                  Next
                </button>
              </>
            ) : (
              <button type="button" className="primary" onClick={() => void complete()} disabled={saving}>
                Finish
              </button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
