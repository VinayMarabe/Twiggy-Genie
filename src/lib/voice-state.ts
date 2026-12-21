import { create } from "zustand";
import type { SayItem } from "./store";

export type MicPermission = "unknown" | "granted" | "denied" | "unsupported";
/** Live state of the conversation's audio, shared by the voice hooks and the scene. */
export interface VoiceState {
  speaking: boolean;
  say: SayItem | null;
  boundary: number;
  caption: string;
  recentSpoken: string;
  spokenAt: number;
  interim: string;
  userSpeaking: boolean;
  nodTick: number;
  micLive: boolean;
  muted: boolean;
  paused: boolean;
  permission: MicPermission;
}
export const useVoice = create<VoiceState>(() => ({
  speaking: false,
  say: null,
  boundary: 0,
  caption: "",
  recentSpoken: "",
  spokenAt: 0,
  interim: "",
  userSpeaking: false,
  nodTick: 0,
  micLive: false,
  muted: false,
  paused: false,
  permission: "unknown",
}));
