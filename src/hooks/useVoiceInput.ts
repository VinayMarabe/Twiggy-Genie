import { useEffect } from "react";
import { useApp } from "@/lib/store";
import { usePrefs } from "@/lib/prefs";
import { useVoice } from "@/lib/voice-state";
import { browserVoiceInput, isEcho } from "@/lib/voice";
import { stopSpeaking } from "./useVoiceOutput";

/** Shown as a caption when the user interrupts the waiter. */
export const BARGE_IN_CAPTION = "Haan, go ahead…";
const PAUSE_MS = 500;

/** The waiter cannot hear here: explain, and move to typing. */
function switchToTyping(permission: "denied" | "unsupported") {
  useVoice.setState({ permission, micLive: false });
  usePrefs.getState().update({ mode: "type" });
  useApp.getState().cannotHear();
}

/**
 * Hands-free listening. While seated in voice mode the mic stays open: speech during
 * the waiter's sentence interrupts him, and a finished utterance is sent as the user's
 * turn. The waiter's own voice coming back through the mic is ignored. Mount once.
 */
export function useVoiceInput() {
  const seated = useApp((s) => s.seated);
  const mode = usePrefs((s) => s.mode);
  const voiceLang = usePrefs((s) => s.voiceLang);
  const muted = useVoice((s) => s.muted);
  const paused = useVoice((s) => s.paused);
  const permission = useVoice((s) => s.permission);
  const wanted = seated && mode === "voice";
  const blocked = permission === "denied" || permission === "unsupported";
  const active = wanted && !muted && !paused && !blocked;

  useEffect(() => {
    if (wanted && !browserVoiceInput.supported) switchToTyping("unsupported");
  }, [wanted]);

  useEffect(() => {
    if (!active) {
      useVoice.setState({ micLive: false, interim: "", userSpeaking: false });
      return;
    }
    let pause: ReturnType<typeof setTimeout> | undefined;
    const own = () => {
      const v = useVoice.getState();
      return {
        recent: v.speaking || Date.now() - v.spokenAt < 1200,
        text: `${v.say?.text ?? ""} ${v.recentSpoken}`,
      };
    };
    browserVoiceInput.start(voiceLang, {
      onReady: () => useVoice.setState({ permission: "granted" }),
      onInterim: (text) => {
        const { recent, text: spoken } = own();
        if (recent && isEcho(text, spoken)) return;
        if (useVoice.getState().speaking) {
          stopSpeaking();
          useVoice.setState({ caption: BARGE_IN_CAPTION });
        }
        useVoice.setState({ interim: text, userSpeaking: true });
        clearTimeout(pause);
        pause = setTimeout(
          () => useVoice.setState((s) => ({ userSpeaking: false, nodTick: s.nodTick + 1 })),
          PAUSE_MS,
        );
      },
      onFinal: (text, startedAt) => {
        clearTimeout(pause);
        const { recent, text: spoken } = own();
        useVoice.setState({ interim: "", userSpeaking: false });
        if (recent && isEcho(text, spoken)) return;
        if (useVoice.getState().speaking) stopSpeaking();
        void useApp.getState().send(text, startedAt);
      },
      onError: (kind) => {
        if (kind === "other") useVoice.setState({ micLive: false, muted: true });
        else switchToTyping(kind);
      },
    });
    useVoice.setState({ micLive: true });
    return () => {
      clearTimeout(pause);
      browserVoiceInput.stop();
    };
  }, [active, voiceLang]);
}
