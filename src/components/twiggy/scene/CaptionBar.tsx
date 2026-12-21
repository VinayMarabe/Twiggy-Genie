import { ArrowRight } from "lucide-react";
import { WAITER_NAME } from "@/lib/config";
import { useApp } from "@/lib/store";
import { useVoice } from "@/lib/voice-state";

/** Subtitles: the waiter's current sentence, and the user's words as they speak. */
export function CaptionBar() {
  const caption = useVoice((s) => s.caption);
  const interim = useVoice((s) => s.interim);
  const options = useApp((s) => s.options);
  const busy = useApp((s) => s.busy);
  const send = useApp((s) => s.send);
  return (
    <div className="caption-bar">
      {options.length > 0 && (
        <div className="quick-replies" aria-label="Quick answers">
          {options.map((option) => (
            <button
              type="button"
              className="chip"
              key={option}
              disabled={busy}
              onClick={() => void send(option)}
            >
              {option}
              <ArrowRight size={12} />
            </button>
          ))}
        </div>
      )}
      <div className="captions">
        <p className="caption-waiter" aria-live="polite">
          {caption && (
            <>
              <span className="caption-name">{WAITER_NAME}</span>
              {caption}
            </>
          )}
        </p>
        <p className="caption-user" aria-live="off">
          {interim}
        </p>
      </div>
    </div>
  );
}
