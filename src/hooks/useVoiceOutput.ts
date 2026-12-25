import { useEffect } from "react";
import { useApp } from "@/lib/store";
import { usePrefs } from "@/lib/prefs";
import { useVoice } from "@/lib/voice-state";
import { browserVoiceOutput, captionOnlyOutput } from "@/lib/voice";

/** Stops the waiter mid-sentence and drops what he was about to say. */
export function stopSpeaking() {
  browserVoiceOutput.cancel();
  captionOnlyOutput.cancel();
  useApp.getState().clearSays();
  useVoice.setState({ speaking: false, say: null, spokenAt: Date.now() });
}

/**
 * Speaks the waiter's queued sentences one at a time and publishes what is being said,
 * so captions, lip-sync and gestures can follow it. Mount once, in the scene.
 */
export function useVoiceOutput() {
  const next = useApp((s) => s.says[0]);
  const seated = useApp((s) => s.seated);
  const speaking = useVoice((s) => s.speaking);
  const paused = useVoice((s) => s.paused);
  useEffect(() => {
    if (!seated || speaking || paused || !next) return;
    useApp.getState().shiftSay();
    const { mode, rajuSpeaks } = usePrefs.getState();
    const output = mode === "voice" || rajuSpeaks ? browserVoiceOutput : captionOnlyOutput;
    // IDs remain available in the receipt and order screen, but never read them
    // aloud, even if a model includes one in its reply.
    const uuid = /\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi;
    const spokenText = next.text
      .replace(new RegExp(`(?:your\\s+)?order\\s*(?:id|number|reference)\\s*(?:is|:)?\\s*${uuid.source}`, "gi"), "Your order is confirmed.")
      .replace(uuid, "")
      .replace(/\s+([,.!?])/g, "$1")
      .replace(/\s{2,}/g, " ")
      .trim();
    useVoice.setState({ speaking: true, say: next, boundary: 0, caption: next.text });
    output.speak(spokenText || "Your order is confirmed.", {
      lang: next.language === "hi" ? "hi-IN" : "en-IN",
      onBoundary: (boundary) => useVoice.setState({ boundary }),
      onEnd: () =>
        useVoice.setState({
          speaking: false,
          say: null,
          recentSpoken: next.text,
          spokenAt: Date.now(),
        }),
    });
  }, [next, seated, speaking, paused]);
  useEffect(() => stopSpeaking, []);
}
