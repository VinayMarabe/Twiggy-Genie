import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { driver, type Driver } from "driver.js/headless";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { TOUR_STEPS, resolveTourTarget, type TourStepMode } from "./tourSteps";
import { RajuCharacter } from "../../Raju/RajuCharacter";
import { TourChecklist, TourPreview } from "./TourPreview";

type TourProgress = { step: number; visited: number[] };
const progressKey = (userKey: string) => `twiggy:tour-progress:${userKey}`;

function readProgress(userKey: string): TourProgress {
  try {
    const raw = sessionStorage.getItem(progressKey(userKey));
    if (!raw) return { step: 0, visited: [0] };
    const parsed = JSON.parse(raw) as Partial<TourProgress>;
    const step = Number.isInteger(parsed.step)
      ? Math.min(TOUR_STEPS.length - 1, Math.max(0, parsed.step!))
      : 0;
    const visited = Array.isArray(parsed.visited)
      ? [
          ...new Set(
            parsed.visited.filter(
              (value): value is number =>
                Number.isInteger(value) && value >= 0 && value < TOUR_STEPS.length,
            ),
          ),
        ]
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

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const MODE_BADGE: Record<TourStepMode, { label: string; tone: string }> = {
  live: { label: "Live spotlight", tone: "live" },
  simulated: { label: "Simulated preview", tone: "simulated" },
  explanatory: { label: "Guide", tone: "explanatory" },
};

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
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);
  const [resolvedMode, setResolvedMode] = useState<TourStepMode>("explanatory");
  const savingRef = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const driverRef = useRef<Driver | null>(null);

  const currentProgress =
    progress.userKey === userKey ? progress : { ...readProgress(userKey), userKey };
  const step = currentProgress.step;
  const current = TOUR_STEPS[step]!;

  useEffect(() => {
    if (progress.userKey !== userKey) setProgress({ ...readProgress(userKey), userKey });
  }, [progress.userKey, userKey]);

  useEffect(() => {
    if (!open || progress.userKey !== userKey) return;
    saveProgress(userKey, progress);
  }, [open, progress, userKey]);

  const measureTarget = useCallback(() => {
    if (!open) {
      setSpotlightRect(null);
      return;
    }
    const target =
      current.preferredMode === "explanatory" ? null : resolveTourTarget(current.targets);
    if (target && current.preferredMode === "live") {
      const rect = target.getBoundingClientRect();
      setSpotlightRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      });
      setResolvedMode("live");
    } else {
      setSpotlightRect(null);
      setResolvedMode(
        current.demoKind !== "none" ? "simulated" : "explanatory",
      );
    }
  }, [current.demoKind, current.preferredMode, current.targets, open]);

  // Headless Driver.js orchestrates target scrolling, highlight lifecycle, and cleanup.
  useEffect(() => {
    if (!open) {
      driverRef.current?.destroy();
      driverRef.current = null;
      setSpotlightRect(null);
      return;
    }

    setError("");
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const target =
      current.preferredMode === "explanatory" ? null : resolveTourTarget(current.targets);

    driverRef.current?.destroy();
    driverRef.current = null;

    if (target && current.preferredMode === "live") {
      const drv = driver({
        animate: !prefersReducedMotion,
        smoothScroll: !prefersReducedMotion,
        allowClose: false,
        disableActiveInteraction: false,
        onHighlighted: () => {
          measureTarget();
        },
      });
      driverRef.current = drv;
      drv.highlight({ element: target });
      measureTarget();
    } else {
      setSpotlightRect(null);
      setResolvedMode(current.demoKind !== "none" ? "simulated" : "explanatory");
    }

    titleRef.current?.focus();

    return () => {
      driverRef.current?.destroy();
      driverRef.current = null;
    };
  }, [current, measureTarget, open]);

  useLayoutEffect(() => {
    if (!open) return;
    const onReflow = () => measureTarget();
    window.addEventListener("resize", onReflow);
    window.addEventListener("scroll", onReflow, true);
    return () => {
      window.removeEventListener("resize", onReflow);
      window.removeEventListener("scroll", onReflow, true);
    };
  }, [measureTarget, open]);

  const goToStep = useCallback(
    (nextStep: number) => {
      const bounded = Math.min(TOUR_STEPS.length - 1, Math.max(0, nextStep));
      setProgress((previous) => ({
        userKey,
        step: bounded,
        visited: [
          ...new Set([
            ...(previous.userKey === userKey ? previous.visited : []),
            bounded,
          ]),
        ],
      }));
    },
    [userKey],
  );

  const restart = useCallback(() => {
    setProgress({ userKey, step: 0, visited: [0] });
  }, [userKey]);

  const pause = useCallback(() => {
    saveProgress(userKey, currentProgress);
    onOpenChange(false);
  }, [currentProgress, onOpenChange, userKey]);

  const complete = useCallback(async () => {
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
      setError(
        completionError instanceof Error
          ? completionError.message
          : "Could not save your tour progress. Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [onComplete, onOpenChange, userKey]);

  // Keyboard navigation: Left/Right arrows move steps, Escape pauses.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        pause();
      } else if (event.key === "ArrowRight" && !saving) {
        if (step < TOUR_STEPS.length - 1) goToStep(step + 1);
      } else if (event.key === "ArrowLeft" && !saving) {
        if (step > 0) goToStep(step - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goToStep, open, pause, saving, step]);

  if (!open) return null;

  const progressPct = Math.round(((step + 1) / TOUR_STEPS.length) * 100);
  const badge = MODE_BADGE[resolvedMode];
  const hasPreview = current.demoKind !== "none";
  const showFallbackNote = resolvedMode !== "live" && current.fallbackNote;

  // Compute responsive card placement: anchor near spotlight when live, otherwise center cleanly.
  let cardStyle: React.CSSProperties | undefined;
  if (
    spotlightRect &&
    resolvedMode === "live" &&
    typeof window !== "undefined" &&
    window.innerWidth >= 768
  ) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = hasPreview ? 520 : 440;
    const maxTop = Math.max(16, vh - (hasPreview ? 600 : 340));
    const placeRight = spotlightRect.left + spotlightRect.width + cardW + 32 < vw;
    const placeLeft = !placeRight && spotlightRect.left - cardW - 32 > 0;
    const placeBelow = !placeRight && !placeLeft && spotlightRect.top + spotlightRect.height + 280 < vh;
    if (placeRight) {
      cardStyle = {
        position: "fixed",
        left: `${spotlightRect.left + spotlightRect.width + 20}px`,
        top: `${Math.min(maxTop, Math.max(16, spotlightRect.top))}px`,
        transform: "none",
      };
    } else if (placeLeft) {
      cardStyle = {
        position: "fixed",
        left: `${Math.max(16, spotlightRect.left - cardW - 20)}px`,
        top: `${Math.min(maxTop, Math.max(16, spotlightRect.top))}px`,
        transform: "none",
      };
    } else if (placeBelow && !hasPreview) {
      cardStyle = {
        position: "fixed",
        left: `${Math.min(vw - cardW - 16, Math.max(16, spotlightRect.left))}px`,
        top: `${spotlightRect.top + spotlightRect.height + 16}px`,
        transform: "none",
      };
    }
  }

  return (
    <div
      className="adaptive-tour-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby="adaptive-tour-title"
      aria-describedby="adaptive-tour-desc"
    >
      <div className="adaptive-tour-backdrop" onClick={pause} aria-hidden="true" />

      {spotlightRect && (
        <div
          className="adaptive-tour-spotlight"
          aria-hidden="true"
          style={{
            top: `${Math.max(4, spotlightRect.top - 6)}px`,
            left: `${Math.max(4, spotlightRect.left - 6)}px`,
            width: `${spotlightRect.width + 12}px`,
            height: `${spotlightRect.height + 12}px`,
          }}
        />
      )}

      <div
        className={`adaptive-tour-card tour-dialog-content ${hasPreview ? "has-preview" : ""}`}
        style={cardStyle}
      >
        <div className="adaptive-tour-header">
          <div className="adaptive-tour-meta">
            <span className="eyebrow" aria-live="polite">
              Step {step + 1} of {TOUR_STEPS.length}
            </span>
            <span className={`tour-mode-pill ${badge.tone}`}>
              {resolvedMode === "live" ? (
                <Eye size={12} />
              ) : resolvedMode === "simulated" ? (
                <ShieldCheck size={12} />
              ) : (
                <Sparkles size={12} />
              )}
              {badge.label}
            </span>
          </div>
          <button
            type="button"
            className="icon-button tour-close-btn"
            aria-label="Close and save tour progress"
            onClick={pause}
          >
            <X size={18} />
          </button>
        </div>

        <div className="adaptive-tour-progress" aria-hidden="true">
          <div className="adaptive-tour-progress-bar" style={{ width: `${progressPct}%` }} />
        </div>

        <div className="adaptive-tour-body">
          <div className="adaptive-tour-intro">
            <div className="tour-raju-badge">
              <RajuCharacter
                state={
                  step === TOUR_STEPS.length - 1
                    ? "farewell"
                    : current.rajuEmotion === "celebrating"
                      ? "success"
                      : current.rajuEmotion === "confirming"
                        ? "excited"
                        : current.rajuEmotion === "concerned" || current.rajuEmotion === "apologetic"
                          ? "error"
                          : current.rajuEmotion === "clarifying"
                            ? "thinking"
                            : current.rajuEmotion
                }
                size="sm"
              />
            </div>
            <div>
              <h2 id="adaptive-tour-title" ref={titleRef} tabIndex={-1}>
                {current.title}
              </h2>
              <p id="adaptive-tour-desc" className="adaptive-tour-desc">
                {current.description}
              </p>
            </div>
          </div>

          {showFallbackNote && (
            <p className="tour-fallback-note">
              <CheckCircle2 size={14} />
              {current.fallbackNote}
            </p>
          )}

          <TourPreview step={step} />

          {step === TOUR_STEPS.length - 1 && (
            <TourChecklist visited={currentProgress.visited} onReview={goToStep} />
          )}

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="tour-actions">
          <div className="tour-actions-left">
            <button
              type="button"
              className="text-button tour-restart-btn"
              onClick={restart}
              disabled={saving || step === 0}
            >
              <RotateCcw size={13} />
              Restart
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => void complete()}
              disabled={saving}
            >
              Skip tour
            </button>
          </div>
          <div className="tour-actions-right">
            <button
              type="button"
              className="secondary"
              onClick={() => goToStep(step - 1)}
              disabled={saving || step === 0}
            >
              <ArrowLeft size={14} />
              Back
            </button>
            {step < TOUR_STEPS.length - 1 ? (
              <>
                <button
                  type="button"
                  className="secondary tour-save-exit"
                  onClick={pause}
                  disabled={saving}
                >
                  Save &amp; exit
                </button>
                <button
                  type="button"
                  className="primary"
                  onClick={() => goToStep(step + 1)}
                  disabled={saving}
                >
                  Next
                  <ArrowRight size={14} />
                </button>
              </>
            ) : (
              <button
                type="button"
                className="primary"
                onClick={() => void complete()}
                disabled={saving}
              >
                Finish
                <CheckCircle2 size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
