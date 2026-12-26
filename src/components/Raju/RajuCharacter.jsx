import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { WAITER_NAME } from "@/lib/config";
import { useLipSync } from "@/hooks/useLipSync";
import { runRajuAnimations } from "./RajuAnimations";
import { getExpressionForState, MOUTH_PATHS, VISEME_SCALES } from "./RajuExpressions";
import "./RajuCharacter.css";

/**
 * RajuCharacter — Professional 2D animated SVG puppet for Twiggy Genie.
 * Uses Motion for React (`motion/react`) for facial expression & state transitions
 * and GSAP (`gsap`) for organic breathing, blinking, and multi-joint sequences.
 *
 * @param {object} props
 * @param {"idle"|"greeting"|"listening"|"thinking"|"speaking"|"recommending"|"excited"|"success"|"error"|"farewell"} [props.state="idle"]
 * @param {"sm"|"lg"} [props.size="lg"]
 * @param {boolean} [props.paused=false]
 * @param {string} [props.className=""]
 */
export function RajuCharacter({
  state = "idle",
  size = "lg",
  paused = false,
  className = "",
}) {
  const rootRef = useRef(null);
  const breatheRef = useRef(null);
  const torsoRef = useRef(null);
  const headRef = useRef(null);
  const eyelidLRef = useRef(null);
  const eyelidRRef = useRef(null);
  const armRRef = useRef(null);
  const forearmRRef = useRef(null);
  const handRRef = useRef(null);
  const armLRef = useRef(null);
  const forearmLRef = useRef(null);
  const handLRef = useRef(null);

  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [gazeOffset, setGazeOffset] = useState({ x: 0, y: 0 });
  const viseme = useLipSync();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Subtle pointer eye-tracking when idle or listening
  useEffect(() => {
    if (reducedMotion || paused || (state !== "idle" && state !== "listening")) {
      setGazeOffset({ x: 0, y: 0 });
      return;
    }
    const onMove = (e) => {
      const el = rootRef.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height * 0.35;
      const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 360));
      const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 360));
      setGazeOffset({ x: dx * 3.5, y: dy * 2.5 });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [paused, reducedMotion, state]);

  // GSAP skeletal & ambient animation controller
  useEffect(() => {
    if (paused) return undefined;
    return runRajuAnimations(
      {
        root: rootRef.current,
        breathe: breatheRef.current,
        torso: torsoRef.current,
        head: headRef.current,
        eyelidL: eyelidLRef.current,
        eyelidR: eyelidRRef.current,
        armR: armRRef.current,
        forearmR: forearmRRef.current,
        handR: handRRef.current,
        armL: armLRef.current,
        forearmL: forearmLRef.current,
        handL: handLRef.current,
      },
      state,
      reducedMotion,
    );
  }, [paused, reducedMotion, state]);

  const expr = getExpressionForState(state);
  const pupilX = expr.pupil.x + gazeOffset.x;
  const pupilY = expr.pupil.y + gazeOffset.y;
  const mouthPath = MOUTH_PATHS[expr.mouth] ?? MOUTH_PATHS.smile;
  const visemeScale = viseme ? VISEME_SCALES[viseme] ?? VISEME_SCALES.rest : null;

  return (
    <motion.div
      className={`raju-puppet raju-puppet-${size} raju-state-${state} ${className}`.trim()}
      data-raju-state={state}
      initial={false}
      animate={
        reducedMotion
          ? { opacity: 1 }
          : {
              scale: state === "listening" ? 1.02 : 1,
            }
      }
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
    >
      <svg
        ref={rootRef}
        viewBox="-40 0 480 520"
        preserveAspectRatio="xMidYMax meet"
        className="raju-svg"
        role="img"
        aria-label={`${WAITER_NAME}, your food assistant (${state})`}
      >
        <defs>
          <linearGradient id="rajuSkin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--raju-skin, #D4956D)" />
            <stop offset="100%" stopColor="var(--raju-skin-shade, #B87650)" />
          </linearGradient>
          <linearGradient id="rajuShirt" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FCF7EE" />
            <stop offset="100%" stopColor="#F0E4D0" />
          </linearGradient>
          <linearGradient id="rajuApron" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F06724" />
            <stop offset="100%" stopColor="#D84E0E" />
          </linearGradient>
          <linearGradient id="rajuHair" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2D221D" />
            <stop offset="100%" stopColor="#19120F" />
          </linearGradient>
          <clipPath id="rajuEyeClipL">
            <ellipse cx="0" cy="0" rx="13.5" ry="15" />
          </clipPath>
          <clipPath id="rajuEyeClipR">
            <ellipse cx="0" cy="0" rx="13.5" ry="15" />
          </clipPath>
        </defs>

        <g ref={torsoRef} id="raju-torso-group">
          <g ref={breatheRef} id="raju-breathe-group">
            {/* 9. Torso & 13. Cream Restaurant Shirt */}
            <g id="raju-shirt">
              <path
                d="M96 520 C98 440 100 380 108 346 C116 312 138 298 168 294 L232 294 C262 298 284 312 292 346 C300 380 302 440 304 520 Z"
                fill="url(#rajuShirt)"
                stroke="#D9CBB8"
                strokeWidth="2"
              />
              {/* Mandarin collar */}
              <path
                d="M174 294 L174 277 C174 269 226 269 226 277 L226 294 Q200 306 174 294 Z"
                fill="#FCF7EE"
                stroke="#D9CBB8"
                strokeWidth="2"
              />
              <circle cx="200" cy="312" r="2.8" fill="#D9CBB8" />
              <circle cx="200" cy="330" r="2.8" fill="#D9CBB8" />
            </g>

            {/* 14. Orange Twiggy Apron */}
            <g id="raju-apron">
              <path
                d="M148 334 C156 318 166 304 176 295 M252 334 C244 318 234 304 224 295"
                stroke="#E85D1A"
                strokeWidth="9"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M146 332 L254 332 L256 402 L275 426 L276 520 L124 520 L125 426 L144 402 Z"
                fill="url(#rajuApron)"
              />
              <path
                d="M132 426 Q200 434 268 426"
                stroke="#BA410A"
                strokeWidth="5.5"
                strokeLinecap="round"
                fill="none"
              />
              {/* Golden Genie lamp pin */}
              <g id="raju-lamp-pin" transform="translate(215 348) scale(0.24)" fill="#F4B942">
                <path d="M44 71c4 27 26 36 53 27 11-4 18-12 22-21l27-17-31 1c-12-12-55-11-71 10Z" />
                <path
                  d="M74 96v14m-13 4h39"
                  stroke="#F4B942"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
              </g>
            </g>
          </g>

          {/* 8. Neck */}
          <g id="raju-neck">
            <path
              d="M182 240 L218 240 L218 292 Q200 302 182 292 Z"
              fill="var(--raju-skin-shade, #B1724D)"
            />
          </g>

          {/* 2. Head */}
          <g transform="translate(200 274)">
            <g ref={headRef} id="raju-head">
              {/* Ears */}
              <path
                id="raju-ears"
                d="M-70 -100 C-86 -100 -88 -74 -70 -72 M70 -100 C86 -100 88 -74 70 -72"
                fill="var(--raju-skin, #C98A63)"
                stroke="var(--raju-skin-shade, #A86A45)"
                strokeWidth="2"
              />
              {/* Natural jawline & facial contour */}
              <path
                id="raju-face"
                d="M-70 -116 C-72 -156 -42 -178 0 -178 C42 -178 72 -156 70 -116 L68 -72 C65 -36 34 -12 0 -12 C-34 -12 -65 -36 -68 -72 Z"
                fill="url(#rajuSkin)"
              />
              {/* Warm cheek tint */}
              <ellipse cx="-44" cy="-64" rx="13" ry="9" fill="#E85D1A" opacity="0.13" />
              <ellipse cx="44" cy="-64" rx="13" ry="9" fill="#E85D1A" opacity="0.13" />

              {/* 1. Distinctive Pompadour Hairstyle */}
              <path
                id="raju-hair"
                d="M-72 -106 C-82 -192 -24 -212 18 -198 C56 -186 86 -150 72 -106 C64 -138 38 -152 0 -150 C-34 -148 -60 -136 -72 -106 Z"
                fill="url(#rajuHair)"
              />
              <path
                d="M-36 -178 Q4 -192 38 -172"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.16"
              />

              {/* 3. Expressive Eyebrows */}
              <g id="raju-eyebrows">
                <motion.path
                  id="raju-brow-l"
                  d="M-44 -120 Q-28 -129 -12 -120"
                  fill="none"
                  stroke="#1E1612"
                  strokeWidth="6.2"
                  strokeLinecap="round"
                  animate={{ y: expr.browL.y, rotate: expr.browL.r }}
                  transition={{ type: "spring", stiffness: 280, damping: 20 }}
                  style={{ originX: "-28px", originY: "-124px" }}
                />
                <motion.path
                  id="raju-brow-r"
                  d="M12 -120 Q28 -129 44 -120"
                  fill="none"
                  stroke="#1E1612"
                  strokeWidth="6.2"
                  strokeLinecap="round"
                  animate={{ y: expr.browR.y, rotate: expr.browR.r }}
                  transition={{ type: "spring", stiffness: 280, damping: 20 }}
                  style={{ originX: "28px", originY: "-124px" }}
                />
              </g>

              {/* 4. Eyes & Independent Eyelids + 5. Pupils */}
              <g id="raju-eyes">
                <g transform="translate(-28 -96)" clipPath="url(#rajuEyeClipL)">
                  <motion.g
                    animate={{ scaleY: expr.eyeScaleY }}
                    transition={{ duration: 0.2 }}
                  >
                    <ellipse rx="13.5" ry="15" fill="#FFFFFF" />
                    <motion.g
                      id="raju-pupil-l"
                      animate={{ x: pupilX, y: pupilY }}
                      transition={{ type: "spring", stiffness: 320, damping: 24 }}
                    >
                      <circle r="7.5" fill="#211814" />
                      <circle cx="2.5" cy="-2.5" r="2.4" fill="#FFFFFF" />
                    </motion.g>
                  </motion.g>
                  <rect
                    ref={eyelidLRef}
                    x="-15"
                    y="-16"
                    width="30"
                    height="32"
                    fill="var(--raju-skin, #C98A63)"
                    style={{ transform: "scaleY(0)" }}
                  />
                </g>

                <g transform="translate(28 -96)" clipPath="url(#rajuEyeClipR)">
                  <motion.g
                    animate={{ scaleY: expr.eyeScaleY }}
                    transition={{ duration: 0.2 }}
                  >
                    <ellipse rx="13.5" ry="15" fill="#FFFFFF" />
                    <motion.g
                      id="raju-pupil-r"
                      animate={{ x: pupilX, y: pupilY }}
                      transition={{ type: "spring", stiffness: 320, damping: 24 }}
                    >
                      <circle r="7.5" fill="#211814" />
                      <circle cx="2.5" cy="-2.5" r="2.4" fill="#FFFFFF" />
                    </motion.g>
                  </motion.g>
                  <rect
                    ref={eyelidRRef}
                    x="-15"
                    y="-16"
                    width="30"
                    height="32"
                    fill="var(--raju-skin, #C98A63)"
                    style={{ transform: "scaleY(0)" }}
                  />
                </g>
              </g>

              {/* 6. Detailed Nose */}
              <path
                id="raju-nose"
                d="M-2 -86 C-4 -76 -11 -66 -2 -61 C4 -58 10 -61 9 -67"
                fill="none"
                stroke="var(--raju-skin-shade, #9F613E)"
                strokeWidth="3.8"
                strokeLinecap="round"
              />

              {/* 7. Mouth & Speaking Visemes */}
              <g id="raju-mouth" transform="translate(0 -34)">
                {visemeScale ? (
                  <motion.ellipse
                    rx="10"
                    ry="9.5"
                    cy="3"
                    fill="#6E2E1D"
                    animate={{ scaleX: visemeScale.sx, scaleY: visemeScale.sy }}
                    transition={{ duration: 0.08 }}
                  />
                ) : (
                  <motion.path
                    d={mouthPath}
                    fill={
                      expr.mouth === "smile" ||
                      expr.mouth === "bigSmile" ||
                      expr.mouth === "openSmile"
                        ? "#FFFFFF"
                        : "none"
                    }
                    stroke="#7B3F2A"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    animate={{ d: mouthPath }}
                    transition={{ duration: 0.22 }}
                  />
                )}
              </g>
            </g>
          </g>

          {/* 10. Upper Arm (Right), 11. Forearm, 12. Hand — overlapping sockets */}
          <g transform="translate(274 322)">
            <g ref={armRRef} id="raju-arm-r">
              <path
                d="M-18 -6 C-18 -18 18 -18 18 -6 L16 68 C16 80 -16 80 -16 68 Z"
                fill="url(#rajuShirt)"
              />
              <g transform="translate(0 66)">
                <g ref={forearmRRef} id="raju-forearm-r">
                  <path
                    d="M-15 -6 C-15 -16 15 -16 15 -6 L13 62 C13 72 -13 72 -13 62 Z"
                    fill="url(#rajuShirt)"
                  />
                  {/* Rolled cuff */}
                  <path
                    d="M-15 56 Q0 62 15 56 L14 66 Q0 72 -14 66 Z"
                    fill="#FCF7EE"
                    stroke="#D9CBB8"
                    strokeWidth="1.5"
                  />
                  <g transform="translate(0 64)">
                    <g ref={handRRef} id="raju-hand-r">
                      {/* Smooth wrist transition matching skin tone */}
                      <path
                        id="raju-wrist-r"
                        d="M-7 -3 L7 -3 L9 8 L-8 8 Z"
                        fill="url(#rajuSkin)"
                      />
                      {/* Natural palm */}
                      <path
                        id="raju-palm-r"
                        d="M-9 6 C-11 13 -9 22 -3 24 L6 24 C10 22 11 13 9 6 Z"
                        fill="url(#rajuSkin)"
                      />
                      {/* Medial thumb */}
                      <path
                        id="raju-thumb-r"
                        d="M-8 8 C-14 9 -17 15 -14 19 C-11 21 -7 18 -6 13 Z"
                        fill="url(#rajuSkin)"
                      />
                      {/* 4 stepped organic fingers */}
                      <g id="raju-fingers-r" fill="url(#rajuSkin)">
                        <rect x="-7.5" y="21" width="3.8" height="12" rx="1.9" />
                        <rect x="-3.1" y="22" width="3.9" height="14" rx="1.95" />
                        <rect x="1.4" y="21.5" width="3.8" height="12.5" rx="1.9" />
                        <rect x="5.7" y="20" width="3.5" height="10" rx="1.75" />
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </g>

          {/* 10. Upper Arm (Left), 11. Forearm, 12. Hand — overlapping sockets */}
          <g transform="translate(126 322)">
            <g ref={armLRef} id="raju-arm-l">
              <path
                d="M-18 -6 C-18 -18 18 -18 18 -6 L16 68 C16 80 -16 80 -16 68 Z"
                fill="url(#rajuShirt)"
              />
              <g transform="translate(0 66)">
                <g ref={forearmLRef} id="raju-forearm-l">
                  <path
                    d="M-15 -6 C-15 -16 15 -16 15 -6 L13 62 C13 72 -13 72 -13 62 Z"
                    fill="url(#rajuShirt)"
                  />
                  {/* Rolled cuff */}
                  <path
                    d="M-15 56 Q0 62 15 56 L14 66 Q0 72 -14 66 Z"
                    fill="#FCF7EE"
                    stroke="#D9CBB8"
                    strokeWidth="1.5"
                  />
                  <g transform="translate(0 64)">
                    <g ref={handLRef} id="raju-hand-l">
                      {/* Smooth wrist transition matching skin tone */}
                      <path
                        id="raju-wrist-l"
                        d="M-7 -3 L7 -3 L8 8 L-9 8 Z"
                        fill="url(#rajuSkin)"
                      />
                      {/* Natural palm */}
                      <path
                        id="raju-palm-l"
                        d="M-9 6 C-11 13 -10 22 -6 24 L3 24 C9 22 11 13 9 6 Z"
                        fill="url(#rajuSkin)"
                      />
                      {/* Medial thumb */}
                      <path
                        id="raju-thumb-l"
                        d="M8 8 C14 9 17 15 14 19 C11 21 7 18 6 13 Z"
                        fill="url(#rajuSkin)"
                      />
                      {/* 4 stepped organic fingers */}
                      <g id="raju-fingers-l" fill="url(#rajuSkin)">
                        <rect x="3.7" y="21" width="3.8" height="12" rx="1.9" />
                        <rect x="-0.8" y="22" width="3.9" height="14" rx="1.95" />
                        <rect x="-5.2" y="21.5" width="3.8" height="12.5" rx="1.9" />
                        <rect x="-9.2" y="20" width="3.5" height="10" rx="1.75" />
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </g>
        </g>
      </svg>
    </motion.div>
  );
}
export default RajuCharacter;
