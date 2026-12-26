import { useEffect, useState } from "react";
import type { Emotion, Gesture } from "@/lib/agent";
import { useApp } from "@/lib/store";
import { useVoice } from "@/lib/voice-state";

export type RajuState =
  | "idle"
  | "greeting"
  | "listening"
  | "thinking"
  | "speaking"
  | "recommending"
  | "excited"
  | "success"
  | "error"
  | "apologetic"
  | "farewell";

export type MouthShape = "smile" | "big" | "neutral" | "worried" | "sheepish";
/** Shoulder and elbow angles in degrees. 0 hangs straight down. */
export interface Arm {
  s: number;
  e: number;
}
/** Everything the character needs to draw one moment. */
export interface Pose {
  bodyY: number;
  bodyR: number;
  bodyS: number;
  headX: number;
  headY: number;
  headR: number;
  browL: [y: number, r: number];
  browR: [y: number, r: number];
  eyeL: number;
  eyeR: number;
  px: number;
  py: number;
  mouth: MouthShape;
  left: Arm;
  right: Arm;
  handL: "pen" | "thumb" | "kiss" | "open" | "fist";
  handR: "pad" | "point" | "open" | "fist";
  /** Looping motion layered on the pose (see the raju-* keyframes). */
  anim: string;
}
const HOLD_L: Arm = { s: 25, e: -105 };
const HOLD_R: Arm = { s: -25, e: 115 };
const REST: Pose = {
  bodyY: 0,
  bodyR: 0,
  bodyS: 1,
  headX: 0,
  headY: 0,
  headR: 0,
  browL: [0, 0],
  browR: [0, 0],
  eyeL: 1,
  eyeR: 1,
  px: 0,
  py: 0,
  mouth: "smile",
  left: HOLD_L,
  right: HOLD_R,
  handL: "pen",
  handR: "pad",
  anim: "",
};
const WORRIED: Partial<Pose> = { browL: [-3, 14], browR: [-3, -14] };
const STATES: Record<Emotion, Partial<Pose>> = {
  idle: {},
  greeting: { mouth: "big", browL: [-6, 0], browR: [-6, 0] },
  listening: { bodyY: 8, bodyS: 1.035, headR: 5, py: 1, browL: [-2, 0], browR: [-2, 0] },
  thinking: {
    left: { s: -50, e: -130 },
    px: -5,
    py: -5,
    headR: -4,
    mouth: "neutral",
    browL: [-4, -6],
    browR: [0, 4],
  },
  speaking: { browL: [-2, 0], browR: [-2, 0] },
  recommending: { mouth: "big", browL: [-6, 0], browR: [-6, 0], bodyY: -4 },
  concerned: {
    ...WORRIED,
    eyeL: 1.22,
    eyeR: 1.22,
    mouth: "worried",
    left: { s: 20, e: -125 },
    handL: "fist",
  },
  clarifying: { headR: 7, browR: [-9, -8], browL: [1, 4], mouth: "neutral" },
  confirming: { headR: -2, py: 1, mouth: "smile", browL: [-1, 0], browR: [-1, 0] },
  celebrating: {
    mouth: "big",
    eyeL: 0.45,
    eyeR: 0.45,
    left: { s: 150, e: 25 },
    right: { s: -150, e: -25 },
    handL: "fist",
    handR: "fist",
    anim: "dance",
  },
  apologetic: { ...WORRIED, mouth: "sheepish", headR: -6, headY: 3, py: 3 },
};
interface Step {
  ms: number;
  pose: Partial<Pose>;
}
const GESTURES: Record<Gesture, Step[]> = {
  wave: [
    { ms: 1300, pose: { right: { s: -140, e: -30 }, handR: "open", anim: "wave" } },
    { ms: 700, pose: { headY: 12, headR: 0, bodyY: 10, eyeL: 0.3, eyeR: 0.3 } },
  ],
  bow: [{ ms: 1100, pose: { headY: 14, bodyY: 12, eyeL: 0.3, eyeR: 0.3, mouth: "smile" } }],
  open_palms: [
    {
      ms: 1400,
      pose: { left: { s: 5, e: 60 }, right: { s: -5, e: -60 }, handL: "open", handR: "open" },
    },
  ],
  point_board: [
    { ms: 1700, pose: { right: { s: -55, e: -30 }, handR: "point", px: 5, py: 2, headR: 5 } },
  ],
  thumbs_up: [{ ms: 1300, pose: { left: { s: 55, e: 120 }, handL: "thumb", mouth: "big" } }],
  chefs_kiss: [
    { ms: 550, pose: { left: { s: -50, e: -130 }, handL: "kiss", eyeL: 0.25, eyeR: 0.25 } },
    { ms: 900, pose: { left: { s: 40, e: 110 }, handL: "open", eyeL: 0.12, mouth: "big" } },
  ],
  wink: [{ ms: 600, pose: { eyeL: 0.12, mouth: "big" } }],
  hand_chest: [
    { ms: 700, pose: { left: { s: 20, e: -125 }, handL: "fist", anim: "shake" } },
    { ms: 900, pose: { left: { s: 20, e: -125 }, handL: "fist" } },
  ],
  head_shake: [{ ms: 800, pose: { anim: "shake" } }],
  pen_tap: [{ ms: 1100, pose: { anim: "tap" } }],
  tick: [{ ms: 1300, pose: { anim: "write", py: 5, headY: 4 } }],
  fist_pump: [
    {
      ms: 1800,
      pose: {
        left: { s: 150, e: 25 },
        right: { s: -150, e: -25 },
        handL: "fist",
        handR: "fist",
        anim: "dance",
      },
    },
  ],
  point_kitchen: [{ ms: 1700, pose: { right: { s: -150, e: 10 }, handR: "point", px: 4, py: -5 } }],
  lean_in: [
    { ms: 1100, pose: { bodyY: 12, bodyS: 1.06, headR: 8, browL: [-5, 0], browR: [-5, 0] } },
    { ms: 1300, pose: { right: { s: -150, e: 10 }, handR: "point", px: 4, py: -5 } },
  ],
  scratch_head: [{ ms: 1600, pose: { left: { s: 120, e: 86 }, handL: "fist", anim: "scratch" } }],
  wince: [{ ms: 800, pose: { eyeL: 0.25, eyeR: 0.25, mouth: "worried", ...WORRIED, headY: 3 } }],
  brow_raise: [{ ms: 1000, pose: { browR: [-10, -8], headR: 4 } }],
  grin: [{ ms: 1100, pose: { mouth: "big", browL: [-5, 0], browR: [-5, 0] } }],
};
const FIDGETS: Partial<Pose>[] = [
  { px: -5, headR: -3 },
  { px: 5, headR: 3 },
  { headR: 6 },
  { anim: "tap" },
  { bodyY: -3, browL: [-3, 0], browR: [-3, 0] },
];
const NOD: Step[] = [{ ms: 600, pose: { anim: "nod" } }];
const WRITE: Step[] = [{ ms: 1000, pose: { anim: "write", py: 5, headY: 4 } }];
const between = (min: number, max: number) => min + Math.random() * (max - min);

export interface WaiterView {
  state: Emotion;
  rajuState: RajuState;
  pose: Pose;
  /** A tool is taking long: he glances toward the kitchen. */
  longWait: boolean;
}

function mapEmotionToRajuState(
  state: Emotion,
  opts: { paused: boolean; hasBlocked: boolean; hasActiveOrder: boolean },
): RajuState {
  if (opts.hasBlocked) return "error";
  if (opts.paused) return "farewell";
  switch (state) {
    case "celebrating":
      return opts.hasActiveOrder ? "success" : "excited";
    case "concerned":
      return "error";
    case "confirming":
      return "excited";
    case "clarifying":
      return "thinking";
    case "greeting":
    case "listening":
    case "thinking":
    case "speaking":
    case "recommending":
    case "apologetic":
    case "idle":
      return state;
  }
}
/**
 * The waiter's state machine. Picks his state from what the conversation is doing,
 * plays the gesture that comes with each sentence, and keeps him alive with blinks
 * and small fidgets.
 */
export function useWaiterState(): WaiterView {
  const say = useVoice((s) => s.say);
  const userSpeaking = useVoice((s) => s.userSpeaking);
  const micLive = useVoice((s) => s.micLive);
  const nodTick = useVoice((s) => s.nodTick);
  const busy = useApp((s) => s.busy);
  const pending = useApp((s) => s.pending);
  const signal = useApp((s) => s.emotion);
  const listenTick = useApp((s) => s.listenTick);
  const cartKey = useApp((s) => s.cart.items.map((i) => `${i.dish.id}x${i.quantity}`).join());
  const [gesture, setGesture] = useState<Partial<Pose> | null>(null);
  const [fidget, setFidget] = useState<Partial<Pose> | null>(null);
  const [blink, setBlink] = useState(false);
  const [attentive, setAttentive] = useState(false);
  const [longWait, setLongWait] = useState(false);
  const [play, setPlay] = useState<{ key: string; steps: Step[] } | null>(null);

  const state: Emotion = say
    ? say.emotion === "idle" || say.emotion === "listening"
      ? "speaking"
      : say.emotion
    : userSpeaking
      ? "listening"
      : busy
        ? signal === "idle"
          ? "thinking"
          : signal
        : pending
          ? "confirming"
          : micLive && attentive
            ? "listening"
            : "idle";

  // Gestures: one per sentence, plus nods while listening and writing on the pad.
  useEffect(() => {
    if (say?.gesture) setPlay({ key: say.id, steps: GESTURES[say.gesture] });
  }, [say]);
  useEffect(() => {
    if (nodTick) setPlay({ key: `nod${nodTick}`, steps: NOD });
  }, [nodTick]);
  useEffect(() => {
    if (cartKey) setPlay({ key: `write${cartKey}`, steps: WRITE });
  }, [cartKey]);
  useEffect(() => {
    if (!play) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let at = 0;
    for (const step of play.steps) {
      timers.push(setTimeout(() => setGesture(step.pose), at));
      at += step.ms;
    }
    timers.push(setTimeout(() => setGesture(null), at));
    return () => timers.forEach(clearTimeout);
  }, [play]);

  // After he finishes a turn he leans in for a few seconds, waiting for the user.
  useEffect(() => {
    if (!listenTick) return;
    setAttentive(true);
    const timer = setTimeout(() => setAttentive(false), 6000);
    return () => clearTimeout(timer);
  }, [listenTick]);
  useEffect(() => {
    setLongWait(false);
    if (!busy) return;
    const timer = setTimeout(() => setLongWait(true), 2500);
    return () => clearTimeout(timer);
  }, [busy]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(
        () => {
          setBlink(true);
          timer = setTimeout(() => {
            setBlink(false);
            schedule();
          }, 130);
        },
        between(2000, 5000),
      );
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (state !== "idle") {
      setFidget(null);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(
        () => {
          setFidget(FIDGETS[Math.floor(Math.random() * FIDGETS.length)] ?? null);
          timer = setTimeout(() => {
            setFidget(null);
            schedule();
          }, 1100);
        },
        between(6000, 10000),
      );
    };
    schedule();
    return () => clearTimeout(timer);
  }, [state]);

  const pose: Pose = {
    ...REST,
    ...STATES[state],
    ...(state === "thinking" && longWait ? { px: 6, py: -4, headR: 6 } : {}),
    ...fidget,
    ...gesture,
  };
  if (blink) {
    pose.eyeL = Math.min(pose.eyeL, 0.08);
    pose.eyeR = Math.min(pose.eyeR, 0.08);
  }
  const paused = useVoice((s) => s.paused);
  const blockedFlash = useApp((s) => s.blockedFlash);
  const activeOrder = useApp((s) => s.activeOrder);
  const rajuState = mapEmotionToRajuState(state, {
    paused,
    hasBlocked: !!blockedFlash,
    hasActiveOrder: !!activeOrder,
  });
  return { state, rajuState, pose, longWait };
}
