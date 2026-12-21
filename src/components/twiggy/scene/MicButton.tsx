import { Mic, MicOff, Volume2 } from "lucide-react";
import { WAITER_NAME } from "@/lib/config";
import { useApp } from "@/lib/store";
import { useVoice } from "@/lib/voice-state";
import { MicWave } from "./MicWave";

export function toggleMute() {
  useVoice.setState((s) => ({ muted: !s.muted }));
}
const PERMISSION = {
  unknown: "Mic: waiting for permission",
  granted: "Mic: allowed",
  denied: "Mic: blocked",
  unsupported: "Mic: not available here",
} as const;
/** The big round mic: tap to mute or unmute. Always shows who has the floor. */
export function MicButton() {
  const muted = useVoice((s) => s.muted);
  const paused = useVoice((s) => s.paused);
  const speaking = useVoice((s) => s.speaking);
  const permission = useVoice((s) => s.permission);
  const busy = useApp((s) => s.busy);
  const micLive = useVoice((s) => s.micLive);
  const status = paused
    ? `${WAITER_NAME} is paused`
    : muted
      ? "Mic muted"
      : speaking
        ? `${WAITER_NAME} is speaking`
        : busy
          ? `${WAITER_NAME} is thinking…`
          : micLive
            ? "Listening…"
            : "Mic is off";
  const look = muted || paused ? "muted" : speaking ? "speaking" : micLive ? "listening" : "muted";
  return (
    <div className="mic-dock">
      <button
        type="button"
        className={`mic-round ${look}`}
        aria-label={muted ? "Unmute microphone" : "Mute microphone"}
        aria-pressed={muted}
        onClick={toggleMute}
      >
        {muted || paused ? (
          <MicOff size={26} />
        ) : speaking ? (
          <Volume2 size={26} />
        ) : (
          <Mic size={26} />
        )}
        {look === "listening" && <MicWave className="in-button" />}
      </button>
      <p className="mic-status" role="status">
        <strong>{status}</strong>
        <span>{PERMISSION[permission]}</span>
      </p>
    </div>
  );
}
