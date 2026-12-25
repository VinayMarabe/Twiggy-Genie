import { usePrefs, type Mode } from "@/lib/prefs";
import { useVoice } from "@/lib/voice-state";

export function setMode(mode: Mode) {
  // Choosing Voice again retries a mic that was blocked earlier.
  if (mode === "voice" && useVoice.getState().permission === "denied")
    useVoice.setState({ permission: "unknown" });
  usePrefs.getState().update({ mode });
}
/** Voice is the default; typing is an explicit choice, remembered per user. */
export function ModeToggle() {
  const mode = usePrefs((s) => s.mode);
  return (
    <div className="mode-toggle" role="group" aria-label="How to talk to your waiter" data-tour="voice-type">
      <button type="button" aria-pressed={mode === "voice"} onClick={() => setMode("voice")}>
        <span aria-hidden="true">🎤</span> Voice
      </button>
      <button type="button" aria-pressed={mode === "type"} onClick={() => setMode("type")}>
        <span aria-hidden="true">⌨️</span> Type
      </button>
    </div>
  );
}
