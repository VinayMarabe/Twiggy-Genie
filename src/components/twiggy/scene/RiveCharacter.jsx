import { useEffect, useRef, useState } from "react";
import { WAITER_NAME } from "@/lib/config";
import "./RiveCharacter.css";

const RIVE_SRC = "/assets/raju-geoffrey.riv";
const ARTBOARD_NAME = "Geoffrey";
const STATE_MACHINE_NAME = "State Machine 1";

/**
 * Client-only inner canvas using `@rive-app/react-webgl2` so SSR never loads CJS WebGL2 bindings.
 */
function RiveCanvas({
  riveMod,
  paused,
  reducedMotion,
  onLoadError,
}) {
  const { useRive, Layout, Fit, Alignment } = riveMod;
  const containerRef = useRef(null);

  const { rive, RiveComponent } = useRive({
    src: RIVE_SRC,
    artboard: ARTBOARD_NAME,
    stateMachine: STATE_MACHINE_NAME,
    autoplay: !reducedMotion && !paused,
    layout: new Layout({
      fit: Fit.Contain,
      alignment: Alignment.BottomCenter,
    }),
    onLoadError,
  });

  useEffect(() => {
    if (!rive) return;
    if (reducedMotion || paused) {
      rive.pause();
    } else {
      rive.play(STATE_MACHINE_NAME);
    }
  }, [rive, reducedMotion, paused]);

  // Keep WebGL2 drawing buffer synced when container resizes (e.g., desktop <-> mobile).
  useEffect(() => {
    const el = containerRef.current;
    if (!rive || !el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      try {
        rive.resizeDrawingSurfaceToCanvas();
      } catch {
        // Ignore resize before surface initialization
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [rive]);

  return (
    <div ref={containerRef} className="rive-canvas-wrap">
      <RiveComponent className="rive-canvas" />
    </div>
  );
}

/**
 * RiveCharacter renders `public/assets/raju-geoffrey.riv` using `@rive-app/react-webgl2`.
 *
 * Asset inspection (verified at runtime):
 * - Artboard: "Geoffrey" (500x455)
 * - Animation: "Idle"
 * - State Machine: "State Machine 1" (0 inputs)
 */
export function RiveCharacter({
  rajuState = "idle",
  size = "lg",
  className = "",
  paused = false,
}) {
  const [riveMod, setRiveMod] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    let active = true;
    import("@rive-app/react-webgl2")
      .then((mod) => {
        if (!active) return;
        const resolved = mod?.useRive ? mod : mod?.default;
        if (resolved?.useRive) setRiveMod(resolved);
        else setLoadFailed(true);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <div
      className={`rive-character rive-size-${size} rive-state-${rajuState} ${className}`.trim()}
      data-raju-state={rajuState}
      data-rive-ready={!loadFailed && !!riveMod ? "true" : "false"}
      role="img"
      aria-label={`${WAITER_NAME}, your waiter (${rajuState})`}
    >
      {loadFailed ? (
        <div className="rive-fallback-badge" aria-live="polite">
          <span>{WAITER_NAME}</span>
        </div>
      ) : riveMod ? (
        <RiveCanvas
          riveMod={riveMod}
          paused={paused}
          reducedMotion={reducedMotion}
          onLoadError={() => setLoadFailed(true)}
        />
      ) : (
        <div className="rive-loading-placeholder" aria-hidden="true" />
      )}
    </div>
  );
}
export default RiveCharacter;
