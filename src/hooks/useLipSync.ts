import { useEffect, useState } from "react";
import { useVoice } from "@/lib/voice-state";

export type Viseme = "rest" | "A" | "E" | "O" | "U" | "M" | "F" | "C";
/** Mouth shape for one character of the sentence being spoken. */
export function visemeFor(char: string | undefined): Viseme {
  const c = (char ?? " ").toLowerCase();
  if ("aáअआ".includes(c)) return "A";
  if ("eiyएइई".includes(c)) return "E";
  if ("oओ".includes(c)) return "O";
  if ("uwउऊ".includes(c)) return "U";
  if ("mbp".includes(c)) return "M";
  if ("fv".includes(c)) return "F";
  return /[\p{L}\p{N}]/u.test(c) ? "C" : "rest";
}
const STEP_MS = 75;
/**
 * Lip-sync from a viseme map: walks the sentence being spoken at speaking pace and
 * snaps to each word boundary the speech engine reports. Null while silent.
 */
export function useLipSync(): Viseme | null {
  const sayId = useVoice((s) => s.say?.id);
  const [viseme, setViseme] = useState<Viseme | null>(null);
  useEffect(() => {
    if (!sayId) {
      setViseme(null);
      return;
    }
    let index = 0;
    let lastBoundary = 0;
    const timer = setInterval(() => {
      const { say, boundary } = useVoice.getState();
      if (boundary !== lastBoundary) {
        lastBoundary = boundary;
        index = boundary;
      }
      setViseme(visemeFor(say?.text[index]));
      index++;
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [sayId]);
  return viseme;
}
