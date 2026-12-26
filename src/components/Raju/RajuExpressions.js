/**
 * Expression & viseme presets for Raju (Concept 1 — Modern Bistro Host).
 * Controls eyebrows, upper/lower eyelids, pupil offsets, and mouth paths.
 */
export const RAJU_EXPRESSIONS = {
  idle: {
    browL: { y: 0, r: 0 },
    browR: { y: 0, r: 0 },
    eyeScaleY: 1,
    pupil: { x: 0, y: 0 },
    mouth: "smile",
  },
  greeting: {
    browL: { y: -5, r: -4 },
    browR: { y: -5, r: 4 },
    eyeScaleY: 1.05,
    pupil: { x: 0, y: -1 },
    mouth: "bigSmile",
  },
  listening: {
    browL: { y: -3, r: -2 },
    browR: { y: -4, r: 3 },
    eyeScaleY: 1.08,
    pupil: { x: 1, y: 1 },
    mouth: "attentive",
  },
  thinking: {
    browL: { y: -4, r: -6 },
    browR: { y: 1, r: 4 },
    eyeScaleY: 0.92,
    pupil: { x: -5, y: -5 },
    mouth: "thinking",
  },
  speaking: {
    browL: { y: -2, r: -2 },
    browR: { y: -2, r: 2 },
    eyeScaleY: 1,
    pupil: { x: 0, y: 0 },
    mouth: "openSmile",
  },
  recommending: {
    browL: { y: -5, r: -3 },
    browR: { y: -6, r: 4 },
    eyeScaleY: 1.06,
    pupil: { x: 4, y: 1 },
    mouth: "bigSmile",
  },
  excited: {
    browL: { y: -7, r: -5 },
    browR: { y: -7, r: 5 },
    eyeScaleY: 1.1,
    pupil: { x: 0, y: -1 },
    mouth: "bigSmile",
  },
  success: {
    browL: { y: -6, r: -4 },
    browR: { y: -6, r: 4 },
    eyeScaleY: 0.85,
    pupil: { x: 0, y: 0 },
    mouth: "bigSmile",
  },
  error: {
    browL: { y: -2, r: 12 },
    browR: { y: -2, r: -12 },
    eyeScaleY: 1.04,
    pupil: { x: 0, y: 2 },
    mouth: "concerned",
  },
  farewell: {
    browL: { y: -4, r: -3 },
    browR: { y: -4, r: 3 },
    eyeScaleY: 0.9,
    pupil: { x: 0, y: 0 },
    mouth: "smile",
  },
};

export const MOUTH_PATHS = {
  smile: "M -21 -2 Q 0 14 21 -2 Q 0 6 -21 -2 Z",
  bigSmile: "M -24 -4 Q 0 24 24 -4 Q 0 4 -24 -4 Z",
  openSmile: "M -20 -3 Q 0 18 20 -3 Q 0 2 -20 -3 Z",
  attentive: "M -15 2 Q 0 9 15 2",
  thinking: "M -12 3 Q 0 1 13 4",
  concerned: "M -16 7 Q 0 -3 16 7",
};

export const VISEME_SCALES = {
  rest: { sx: 1.25, sy: 0.22 },
  A: { sx: 1.25, sy: 1.15 },
  E: { sx: 1.55, sy: 0.62 },
  O: { sx: 0.92, sy: 1.12 },
  U: { sx: 0.65, sy: 0.72 },
  M: { sx: 1.35, sy: 0.14 },
  F: { sx: 1.22, sy: 0.34 },
  C: { sx: 1.28, sy: 0.48 },
};

export function getExpressionForState(state) {
  return RAJU_EXPRESSIONS[state] ?? RAJU_EXPRESSIONS.idle;
}
