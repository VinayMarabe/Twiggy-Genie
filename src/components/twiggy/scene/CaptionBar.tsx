import { ArrowRight } from "lucide-react";
import { WAITER_NAME } from "@/lib/config";
import { useApp } from "@/lib/store";
import { useVoice } from "@/lib/voice-state";

const STARTER_PROMPTS = [
  "Biryani for two",
  "Light Jain dinner under ₹400",
  "Something spicy",
];

/** Subtitles: the waiter's current sentence, and the user's words as they speak. */
export function CaptionBar() {
  const caption = useVoice((s) => s.caption);
  const interim = useVoice((s) => s.interim);
  const options = useApp((s) => s.options);
  const boardCount = useApp((s) => s.board.length);
  const pending = useApp((s) => s.pending);
  const seated = useApp((s) => s.seated);
  const busy = useApp((s) => s.busy);
  const send = useApp((s) => s.send);
  const chips =
    options.length > 0
      ? options
      : seated && boardCount === 0 && !pending
        ? STARTER_PROMPTS
        : [];
  return (
    <div className="caption-bar">
      {chips.length > 0 && (
        <div className="quick-replies" aria-label="Quick answers">
          {chips.map((option) => (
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
