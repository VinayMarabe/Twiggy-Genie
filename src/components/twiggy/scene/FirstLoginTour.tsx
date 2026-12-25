import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const steps = [
  {
    title: "Welcome to Twiggy Genie",
    description: "Meet your food companion. This tour is only a guide; it will not add dishes or create an order.",
    targets: ["welcome"],
    fallbacks: ["scene-header"],
  },
  {
    title: "Your profile",
    description: "Open your account menu to review your diet, allergens, delivery city, address, and budget.",
    targets: ["profile-strip"],
    fallbacks: ["scene-header"],
  },
  {
    title: "Voice or type",
    description: "Choose how you would like to talk to Raju. You can switch modes whenever you like.",
    targets: ["voice-type"],
    fallbacks: ["scene-dock"],
  },
  {
    title: "Dish cards",
    description: "Your suggestions appear here with price, spice, and safety details. Nothing is added by this tour.",
    targets: ["dish-cards"],
    fallbacks: ["scene-props"],
  },
  {
    title: "Your cart",
    description: "The notepad shows what you have chosen so far. On a phone, tap the order pill to open it.",
    targets: ["cart-panel", "cart-panel-mobile"],
    fallbacks: ["scene-props"],
  },
  {
    title: "Save a regular",
    description: "Tap a dish heart to save it. Regulars are checked again against your current profile when used.",
    targets: ["regulars-heart"],
    fallbacks: ["dish-cards", "scene-props"],
  },
  {
    title: "Preview before confirming",
    description: "Review the bill first. Nothing is ordered until you confirm a fresh preview with a new explicit yes.",
    targets: ["preview-confirm-button", "preview-confirm"],
    fallbacks: ["cart-panel", "cart-panel-mobile", "scene-props"],
  },
  {
    title: "Track an order",
    description: "After a real order, its tracker appears here. This tour will not create an order for you.",
    targets: ["order-tracker"],
    fallbacks: ["tracker-container", "scene-header"],
  },
  {
    title: "Orders and reorder",
    description: "Open your account menu for Orders. Reorder rebuilds your cart and still needs a fresh preview and yes.",
    targets: ["orders-reorder"],
    fallbacks: ["profile-strip", "scene-header"],
  },
  {
    title: "Do it for me",
    description: "Complete preferences help Raju choose safely and stay within budget. Even then, a preview and your later yes are required.",
    targets: ["do-it-for-me"],
    fallbacks: ["scene-dock"],
  },
  {
    title: "Kitchen notes",
    description: "Kitchen notes show tool activity and safety blocks after real interactions. The tour adds no sample data.",
    targets: ["tool-trace"],
    fallbacks: ["kitchen-notes", "scene-header"],
  },
];

export function FirstLoginTour({
  open,
  onOpenChange,
  onComplete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: () => Promise<void>;
}) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const savingRef = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const current = steps[step]!;

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setError("");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    titleRef.current?.focus();
    const target = [...current.targets, ...current.fallbacks]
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

  const complete = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      await onComplete();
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
        else void complete();
      }}
    >
      <DialogContent className="tour-dialog-content">
        <p className="eyebrow" aria-live="polite">Step {step + 1} of {steps.length}</p>
        <DialogTitle ref={titleRef} tabIndex={-1}>{current.title}</DialogTitle>
        <DialogDescription>{current.description}</DialogDescription>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="tour-actions">
          <button type="button" className="secondary" onClick={() => void complete()} disabled={saving}>
            Skip tour
          </button>
          <div>
            <button
              type="button"
              className="secondary"
              onClick={() => setStep((index) => Math.max(0, index - 1))}
              disabled={saving || step === 0}
            >
              Back
            </button>
            {step < steps.length - 1 ? (
              <button type="button" className="primary" onClick={() => setStep((index) => index + 1)} disabled={saving}>
                Next
              </button>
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
