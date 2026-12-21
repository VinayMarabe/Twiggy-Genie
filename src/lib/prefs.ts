import { create } from "zustand";
import type { VoiceLang } from "./voice";

export type Mode = "voice" | "type";
export const SKIN_TONES = ["Warm brown", "Deep brown", "Golden"] as const;
interface Saved {
  mode: Mode;
  rajuSpeaks: boolean;
  ambient: boolean;
  skin: number;
  voiceLang: VoiceLang;
}
const defaults: Saved = {
  mode: "voice",
  rajuSpeaks: false,
  ambient: false,
  skin: 0,
  voiceLang: "en-IN",
};
interface Prefs extends Saved {
  userKey: string;
  /** Read this user's saved choices. Call from an effect: it uses browser storage. */
  load: (userKey: string) => void;
  update: (patch: Partial<Saved>) => void;
}
const key = (userKey: string) => `twiggy:prefs:${userKey}`;
/** Per-user experience choices (voice or typing, sound, the waiter's look). */
export const usePrefs = create<Prefs>((set, get) => ({
  ...defaults,
  userKey: "guest",
  load: (userKey) => {
    let saved: Partial<Saved> = {};
    try {
      saved = JSON.parse(localStorage.getItem(key(userKey)) ?? "{}") as Partial<Saved>;
    } catch {
      saved = {};
    }
    set({ ...defaults, ...saved, userKey });
  },
  update: (patch) => {
    set(patch);
    const { mode, rajuSpeaks, ambient, skin, voiceLang, userKey } = get();
    try {
      localStorage.setItem(
        key(userKey),
        JSON.stringify({ mode, rajuSpeaks, ambient, skin, voiceLang }),
      );
    } catch {
      /* storage unavailable: the choice lasts for this visit */
    }
  },
}));
