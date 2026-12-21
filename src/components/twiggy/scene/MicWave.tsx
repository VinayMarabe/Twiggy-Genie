import { useEffect, useRef } from "react";
import { useVoice } from "@/lib/voice-state";
import { browserVoiceInput } from "@/lib/voice";

const BARS = [0.5, 0.8, 1, 0.7, 0.45];
/** Live mic waveform. Drawn straight to the DOM each frame, so nothing re-renders. */
export function MicWave({ className = "" }: { className?: string }) {
  const micLive = useVoice((s) => s.micLive);
  const root = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!micLive) return;
    let frame = 0;
    const tick = (time: number) => {
      const measured = browserVoiceInput.level();
      const level =
        measured ?? (useVoice.getState().userSpeaking ? 0.35 + 0.25 * Math.sin(time / 90) : 0.04);
      root.current?.style.setProperty("--level", Math.max(0.08, level).toFixed(2));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [micLive]);
  if (!micLive) return null;
  return (
    <span ref={root} className={`mic-wave ${className}`} aria-hidden="true">
      {BARS.map((weight, i) => (
        <span key={i} style={{ "--weight": weight } as React.CSSProperties} />
      ))}
    </span>
  );
}
