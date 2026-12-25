import { create } from "zustand";
import type { VoiceLang } from "./voice";

export type Mode = "voice" | "type";
export const SKIN_TONES = ["Warm brown", "Deep brown", "Golden"] as const;
export function indiaClockTime(date = new Date()) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}
interface Saved {
  mode: Mode;
  rajuSpeaks: boolean;
  ambient: boolean;
  skin: number;
  voiceLang: VoiceLang;
  currentTime: string;
  doItForMe: boolean;
  foodPreferences: string;
}
const defaults: Saved = {
  mode: "voice",
  rajuSpeaks: false,
  ambient: false,
  skin: 0,
  voiceLang: "en-IN",
  currentTime: indiaClockTime(),
  doItForMe: false,
  foodPreferences: "",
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
    set({ ...defaults, ...saved, currentTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(saved.currentTime ?? "") ? saved.currentTime! : defaults.currentTime, userKey });
  },
  update: (patch) => {
    set(patch);
    const { mode, rajuSpeaks, ambient, skin, voiceLang, currentTime, doItForMe, foodPreferences, userKey } = get();
    try {
      localStorage.setItem(
        key(userKey),
        JSON.stringify({ mode, rajuSpeaks, ambient, skin, voiceLang, currentTime, doItForMe, foodPreferences }),
      );
    } catch {
      /* storage unavailable: the choice lasts for this visit */
    }
  },
}));
