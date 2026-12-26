import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { WAITER_NAME } from "@/lib/config";
import { useApp } from "@/lib/store";
import { usePrefs } from "@/lib/prefs";
import { useVoice } from "@/lib/voice-state";
import { browserVoiceInput } from "@/lib/voice";
import { useLipSync, type Viseme } from "@/hooks/useLipSync";
import type { Arm, MouthShape, Pose, WaiterView } from "@/hooks/useWaiterState";

const rotate = (deg: number): CSSProperties => ({ transform: `rotate(${deg}deg)` });
const MOUTHS: Record<MouthShape, string> = {
  smile: "M-21 -2 Q0 15 21 -2",
  big: "M-25 -4 Q0 30 25 -4 Z",
  neutral: "M-13 3 Q0 7 13 3",
  worried: "M-16 8 Q0 -3 16 8",
  sheepish: "M-18 3 Q-8 10 0 4 Q8 -2 18 5",
};
const VISEMES: Record<Viseme, [x: number, y: number]> = {
  rest: [1.4, 0.16],
  A: [1.35, 1.3],
  E: [1.75, 0.65],
  O: [0.95, 1.25],
  U: [0.62, 0.75],
  M: [1.45, 0.12],
  F: [1.3, 0.36],
  C: [1.35, 0.5],
};
/** Mustache and mouth. Re-renders on its own at speaking pace so the rest stays still. */
function Mouth({ shape }: { shape: MouthShape }) {
  const viseme = useLipSync();
  const [sx, sy] = VISEMES[viseme ?? "rest"];
  return (
    <>
      <g transform="translate(0 -34)">
        {(Object.keys(MOUTHS) as MouthShape[]).map((name) => (
          <path
            key={name}
            className="raju-fade"
            d={MOUTHS[name]}
            style={{ opacity: !viseme && name === shape ? 1 : 0 }}
            fill={name === "big" ? "var(--raju-mouth)" : "none"}
            stroke="var(--raju-mouth)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        <path
          className="raju-fade"
          d="M-18 -2 Q0 6 18 -2 L16 4 Q0 10 -16 4 Z"
          fill="var(--card)"
          style={{ opacity: !viseme && shape === "big" ? 1 : 0 }}
        />
        <ellipse
          className="raju-viseme"
          rx="10"
          ry="10"
          cy="4"
          fill="var(--raju-mouth)"
          style={{ opacity: viseme ? 1 : 0, transform: `scale(${sx}, ${sy})` }}
        />
      </g>
      <g transform="translate(0 -52)">
        <path
          className="raju-viseme"
          style={{ transform: `translateY(${viseme && viseme !== "rest" ? -1.5 * sy : 0}px)` }}
          d="M0 -5 C-12 -15 -32 -12 -47 3 C-36 0 -24 8 0 3 C24 8 36 0 47 3 C32 -12 12 -15 0 -5 Z"
          fill="var(--raju-hair)"
        />
      </g>
    </>
  );
}
function Limb({
  x,
  y,
  arm,
  side,
  children,
}: {
  x: number;
  y: number;
  arm: Arm;
  side: "l" | "r";
  children: ReactNode;
}) {
  const sleeve = { stroke: "var(--raju-shirt)", strokeLinecap: "round" as const };
  const edge = { stroke: "var(--raju-line)", strokeLinecap: "round" as const };
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="raju-part" style={rotate(arm.s)}>
        <line y2="68" strokeWidth="38" {...edge} />
        <g transform="translate(0 68)">
          <g className="raju-part" style={rotate(arm.e)}>
            <g className={`raju-forearm-${side}`}>
              <line y2="64" strokeWidth="32" {...edge} />
            </g>
          </g>
        </g>
        <line y2="68" strokeWidth="34" {...sleeve} />
        <g transform="translate(0 68)">
          <g className="raju-part" style={rotate(arm.e)}>
            <g className={`raju-forearm-${side}`}>
              <line y2="64" strokeWidth="28" {...sleeve} />
              {children}
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}
function Fingers() {
  return (
    <>
      {[-13, -6, 1, 8].map((fx) => (
        <rect key={fx} x={fx} y="96" width="6" height="18" rx="3" fill="var(--raju-skin)" />
      ))}
      <rect x="-21" y="84" width="8" height="15" rx="4" fill="var(--raju-skin)" />
    </>
  );
}
function Hand({
  shape,
  lines,
  ticks,
}: {
  shape: Pose["handL"] | Pose["handR"];
  lines: number;
  ticks: boolean;
}) {
  return (
    <>
      {shape === "pad" && (
        <g transform="translate(0 84) rotate(-90)">
          <rect
            x="-25"
            y="-46"
            width="50"
            height="64"
            rx="4"
            fill="var(--card)"
            stroke="var(--raju-line)"
            strokeWidth="2"
          />
          <rect x="-25" y="-46" width="50" height="9" rx="4" fill="var(--primary)" />
          {Array.from({ length: Math.min(4, lines) }, (_, i) => (
            <g key={i} className="raju-pad-line">
              <line
                x1="-13"
                x2="17"
                y1={-27 + i * 10}
                y2={-27 + i * 10}
                stroke="var(--muted-foreground)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {ticks && (
                <path
                  d={`M-21 ${-28 + i * 10} l2.5 3 l4.5 -6`}
                  fill="none"
                  stroke="var(--safe)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              )}
            </g>
          ))}
        </g>
      )}
      {shape === "pen" && (
        <g>
          <line
            x1="-7"
            y1="70"
            x2="9"
            y2="118"
            stroke="var(--foreground)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <line
            x1="7.5"
            y1="113"
            x2="9.5"
            y2="119"
            stroke="var(--primary)"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      )}
      {shape === "point" && (
        <rect x="-4" y="94" width="9" height="26" rx="4.5" fill="var(--raju-skin)" />
      )}
      {shape === "thumb" && (
        <rect x="-5" y="94" width="11" height="24" rx="5.5" fill="var(--raju-skin)" />
      )}
      {shape === "kiss" && <circle cy="104" r="7" fill="var(--raju-skin)" />}
      {shape === "open" && <Fingers />}
      <rect
        x="-17"
        y="62"
        width="34"
        height="10"
        rx="4"
        fill="var(--raju-shirt)"
        stroke="var(--raju-line)"
      />
      <circle cy="86" r="16" fill="var(--raju-skin)" />
    </>
  );
}
function Eye({ x, open, px, py }: { x: number; open: number; px: number; py: number }) {
  return (
    <g transform={`translate(${x} -98)`}>
      <g className="raju-eye" style={{ transform: `scaleY(${open})` }}>
        <ellipse rx="13" ry="14.5" fill="var(--card)" />
        <g className="raju-part" style={{ transform: `translate(${px}px, ${py}px)` }}>
          <circle r="7.2" fill="var(--raju-hair)" />
          <circle cx="2.4" cy="-2.6" r="2.3" fill="var(--card)" />
        </g>
      </g>
    </g>
  );
}
function Brow({ x, pose }: { x: number; pose: [number, number] }) {
  return (
    <g transform={`translate(${x} -124)`}>
      <g className="raju-brow">
        <g
          className="raju-part"
          style={{ transform: `translateY(${pose[0]}px) rotate(${pose[1]}deg)` }}
        >
          <path
            d="M-15 2 Q0 -7 15 2"
            fill="none"
            stroke="var(--raju-hair)"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
        </g>
      </g>
    </g>
  );
}

/** The waiter: a layered SVG whose parts follow the pose from useWaiterState. */
export function WaiterCharacter({ view }: { view: WaiterView }) {
  const { state, rajuState, pose } = view;
  const skin = usePrefs((s) => s.skin);
  const lines = useApp((s) => s.cart.items.length);
  const ticks = useApp((s) => !!s.pending);
  const micLive = useVoice((s) => s.micLive);
  const svg = useRef<SVGSVGElement>(null);

  // Eyebrows lift with how loudly the user is speaking, without re-rendering.
  useEffect(() => {
    if (!micLive) return;
    let frame = 0;
    const tick = () => {
      const level = browserVoiceInput.level() ?? (useVoice.getState().userSpeaking ? 0.4 : 0);
      svg.current?.style.setProperty("--tone", level.toFixed(2));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      svg.current?.style.setProperty("--tone", "0");
    };
  }, [micLive]);

  const padInHand = pose.handR === "pad";
  return (
    <svg
      ref={svg}
      viewBox="-40 0 480 520"
      className={`raju raju-skin-${skin} raju-${state} raju-state-${rajuState} ${pose.anim ? `raju-do-${pose.anim}` : ""}`}
      role="img"
      aria-label={`${WAITER_NAME}, your waiter`}
      data-state={state}
      data-raju-state={rajuState}
    >
      <g
        className="raju-part raju-body"
        style={{
          transform: `translateY(${pose.bodyY}px) rotate(${pose.bodyR}deg) scale(${pose.bodyS})`,
        }}
      >
        <g className="raju-sway">
          <g className="raju-breathe">
            <path
              d="M98 520 L104 352 C104 320 128 302 160 297 L240 297 C272 302 296 320 296 352 L302 520 Z"
              fill="var(--raju-shirt)"
              stroke="var(--raju-line)"
              strokeWidth="1.5"
            />
            <path
              d="M176 297 L200 326 L224 297"
              fill="none"
              stroke="var(--raju-line)"
              strokeWidth="3"
            />
            <path
              d="M152 332 L176 297 M248 332 L224 297"
              stroke="var(--primary)"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path d="M152 330 H248 V402 L272 424 V520 H128 V424 L152 402 Z" fill="var(--primary)" />
            <g transform="translate(176 346) scale(0.3)" fill="var(--primary-foreground)">
              <path d="M44 71c4 27 26 36 53 27 11-4 18-12 22-21l27-17-31 1c-12-12-55-11-71 10Z" />
              <path
                d="M74 96v14m-13 4h39"
                stroke="var(--primary-foreground)"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path d="m122 17 2 8 8 2-8 2-2 8-2-8-8-2 8-2 2-8Z" />
            </g>
            <path
              d="M168 446 H232 V496 H168 Z"
              fill="none"
              stroke="var(--primary-foreground)"
              strokeWidth="2.5"
              strokeDasharray="5 5"
              opacity="0.7"
            />
            <g className="raju-fade" style={{ opacity: padInHand ? 0 : 1 }}>
              <rect
                x="180"
                y="428"
                width="40"
                height="34"
                rx="3"
                fill="var(--card)"
                stroke="var(--raju-line)"
              />
              <rect x="180" y="428" width="40" height="7" rx="3" fill="var(--foreground)" />
            </g>
          </g>
          <rect x="183" y="244" width="34" height="62" rx="14" fill="var(--raju-skin-shade)" />
          <g transform="translate(200 276)">
            <g
              className="raju-part"
              style={{
                transform: `translate(${pose.headX}px, ${pose.headY}px) rotate(${pose.headR}deg)`,
              }}
            >
              <g className="raju-head">
                <circle className="raju-ear-glow" cy="-92" r="100" />
                <circle cx="-74" cy="-88" r="14" fill="var(--raju-skin)" />
                <circle cx="74" cy="-88" r="14" fill="var(--raju-skin)" />
                <circle cx="-75" cy="-88" r="6" fill="var(--raju-skin-shade)" />
                <circle cx="75" cy="-88" r="6" fill="var(--raju-skin-shade)" />
                <ellipse cy="-92" rx="74" ry="84" fill="var(--raju-skin)" />
                <path
                  d="M-75 -100 C-86 -186 -22 -198 10 -192 C62 -190 86 -150 75 -100 C66 -134 40 -152 0 -150 C-30 -149 -60 -136 -75 -100 Z"
                  fill="var(--raju-hair)"
                />
                <circle cx="-48" cy="-64" r="13" fill="var(--primary)" opacity="0.16" />
                <circle cx="48" cy="-64" r="13" fill="var(--primary)" opacity="0.16" />
                <Brow x={-30} pose={pose.browL} />
                <Brow x={30} pose={pose.browR} />
                <Eye x={-30} open={pose.eyeL} px={pose.px} py={pose.py} />
                <Eye x={30} open={pose.eyeR} px={pose.px} py={pose.py} />
                <path
                  d="M-3 -86 Q-12 -64 -1 -61 Q8 -60 8 -67"
                  fill="none"
                  stroke="var(--raju-skin-shade)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <Mouth shape={pose.mouth} />
              </g>
            </g>
          </g>
          <Limb x={272} y={322} arm={pose.right} side="r">
            <Hand shape={pose.handR} lines={lines} ticks={ticks} />
          </Limb>
          <Limb x={128} y={322} arm={pose.left} side="l">
            <Hand shape={pose.handL} lines={0} ticks={false} />
          </Limb>
        </g>
      </g>
    </svg>
  );
}
