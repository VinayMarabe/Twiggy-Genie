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
  smile: "M-20 -1 Q0 16 20 -1",
  big: "M-23 -3 Q0 26 23 -3 Z",
  neutral: "M-12 3 Q0 7 12 3",
  worried: "M-15 8 Q0 -3 15 8",
  sheepish: "M-17 3 Q-7 10 0 4 Q7 -2 17 5",
};

const VISEMES: Record<Viseme, [x: number, y: number]> = {
  rest: [1.35, 0.18],
  A: [1.3, 1.25],
  E: [1.7, 0.65],
  O: [0.95, 1.2],
  U: [0.64, 0.75],
  M: [1.4, 0.14],
  F: [1.28, 0.36],
  C: [1.32, 0.5],
};

/** Clean-shaven warm smile + lip-synced mouth (Concept 1: Modern Bistro Host). */
function Mouth({ shape }: { shape: MouthShape }) {
  const viseme = useLipSync();
  const [sx, sy] = VISEMES[viseme ?? "rest"];
  return (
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
        d="M-17 -1 Q0 6 17 -1 L15 5 Q0 10 -15 5 Z"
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
        <line y2="66" strokeWidth="38" {...edge} />
        <g transform="translate(0 66)">
          <g className="raju-part" style={rotate(arm.e)}>
            <g className={`raju-forearm-${side}`}>
              <line y2="62" strokeWidth="32" {...edge} />
            </g>
          </g>
        </g>
        <line y2="66" strokeWidth="34" {...sleeve} />
        <g transform="translate(0 66)">
          <g className="raju-part" style={rotate(arm.e)}>
            <g className={`raju-forearm-${side}`}>
              <line y2="62" strokeWidth="28" {...sleeve} />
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
      {[-12, -5, 2, 9].map((fx) => (
        <rect key={fx} x={fx} y="92" width="6" height="17" rx="3" fill="var(--raju-skin)" />
      ))}
      <rect x="-20" y="81" width="8" height="14" rx="4" fill="var(--raju-skin)" />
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
        <g transform="translate(0 82) rotate(-90)">
          <rect
            x="-24"
            y="-44"
            width="48"
            height="62"
            rx="6"
            fill="var(--card)"
            stroke="var(--raju-line)"
            strokeWidth="2"
          />
          <rect x="-24" y="-44" width="48" height="10" rx="5" fill="var(--primary)" />
          {Array.from({ length: Math.min(4, lines) }, (_, i) => (
            <g key={i} className="raju-pad-line">
              <line
                x1="-12"
                x2="16"
                y1={-25 + i * 10}
                y2={-25 + i * 10}
                stroke="var(--muted-foreground)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {ticks && (
                <path
                  d={`M-20 ${-26 + i * 10} l2.5 3 l4.5 -6`}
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
            y1="68"
            x2="9"
            y2="114"
            stroke="var(--foreground)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <line
            x1="7.5"
            y1="109"
            x2="9.5"
            y2="115"
            stroke="var(--primary)"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      )}
      {shape === "point" && (
        <rect x="-4" y="90" width="9" height="25" rx="4.5" fill="var(--raju-skin)" />
      )}
      {shape === "thumb" && (
        <rect x="-5" y="90" width="11" height="23" rx="5.5" fill="var(--raju-skin)" />
      )}
      {shape === "kiss" && <circle cy="100" r="7" fill="var(--raju-skin)" />}
      {shape === "open" && <Fingers />}
      <rect
        x="-16"
        y="60"
        width="32"
        height="10"
        rx="4"
        fill="var(--raju-shirt)"
        stroke="var(--raju-line)"
      />
      <circle cy="84" r="15.5" fill="var(--raju-skin)" />
    </>
  );
}

function Eye({ x, open, px, py }: { x: number; open: number; px: number; py: number }) {
  return (
    <g transform={`translate(${x} -96)`}>
      <g className="raju-eye" style={{ transform: `scaleY(${open})` }}>
        <ellipse rx="13.5" ry="15" fill="var(--card)" />
        <g className="raju-part" style={{ transform: `translate(${px}px, ${py}px)` }}>
          <circle r="7.8" fill="var(--raju-hair)" />
          <circle cx="2.6" cy="-2.6" r="2.5" fill="var(--card)" />
        </g>
      </g>
    </g>
  );
}

function Brow({ x, pose }: { x: number; pose: [number, number] }) {
  return (
    <g transform={`translate(${x} -122)`}>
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

/**
 * Concept 1 — Modern Bistro Host Raju:
 * Swept pompadour, clean-shaven warm smile, cream mandarin-collar shirt,
 * Twiggy orange bib apron with golden Genie lamp pin, and 11-state animation.
 */
export function WaiterCharacter({
  view,
  size = "lg",
}: {
  view: WaiterView;
  size?: "sm" | "lg";
}) {
  const { state, rajuState, pose } = view;
  const skin = usePrefs((s) => s.skin);
  const lines = useApp((s) => s.cart.items.length);
  const ticks = useApp((s) => !!s.pending);
  const micLive = useVoice((s) => s.micLive);
  const svg = useRef<SVGSVGElement>(null);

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
      className={`raju raju-size-${size} raju-skin-${skin} raju-${state} raju-state-${rajuState} ${pose.anim ? `raju-do-${pose.anim}` : ""}`}
      role="img"
      aria-label={`${WAITER_NAME}, your waiter (${rajuState})`}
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
            {/* Warm cream mandarin-collar shirt */}
            <path
              d="M96 520 L103 354 C103 320 128 300 162 296 L238 296 C272 300 297 320 297 354 L304 520 Z"
              fill="var(--raju-shirt)"
              stroke="var(--raju-line)"
              strokeWidth="1.5"
            />
            <path
              d="M174 294 L174 277 C174 270 226 270 226 277 L226 294 Q200 304 174 294 Z"
              fill="var(--raju-shirt)"
              stroke="var(--raju-line)"
              strokeWidth="1.5"
            />
            <circle cx="200" cy="310" r="2.8" fill="var(--raju-line)" />
            <circle cx="200" cy="328" r="2.8" fill="var(--raju-line)" />
            {/* Twiggy orange bib apron & straps */}
            <path
              d="M150 334 L174 296 M250 334 L226 296"
              stroke="var(--primary)"
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            <path
              d="M148 332 H252 V404 L274 426 V520 H126 V426 L148 404 Z"
              fill="var(--primary)"
            />
            {/* Golden Genie lamp pin on left chest */}
            <g transform="translate(216 346) scale(0.24)" fill="#F4B942">
              <path d="M44 71c4 27 26 36 53 27 11-4 18-12 22-21l27-17-31 1c-12-12-55-11-71 10Z" />
              <path
                d="M74 96v14m-13 4h39"
                stroke="#F4B942"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path d="m122 17 2 8 8 2-8 2-2 8-2-8-8-2 8-2 2-8Z" />
            </g>
            {/* Apron pocket + tucked notepad */}
            <path
              d="M168 446 H232 V496 H168 Z"
              fill="none"
              stroke="var(--primary-foreground)"
              strokeWidth="2.5"
              strokeDasharray="5 5"
              opacity="0.72"
            />
            <g className="raju-fade" style={{ opacity: padInHand ? 0 : 1 }}>
              <rect
                x="180"
                y="428"
                width="40"
                height="34"
                rx="4"
                fill="var(--card)"
                stroke="var(--raju-line)"
              />
              <rect x="180" y="428" width="40" height="7" rx="3" fill="var(--foreground)" />
            </g>
          </g>

          <rect x="183" y="242" width="34" height="54" rx="14" fill="var(--raju-skin-shade)" />

          <g transform="translate(200 274)">
            <g
              className="raju-part"
              style={{
                transform: `translate(${pose.headX}px, ${pose.headY}px) rotate(${pose.headR}deg)`,
              }}
            >
              <g className="raju-head">
                <circle className="raju-ear-glow" cy="-92" r="100" />
                <circle cx="-72" cy="-88" r="14" fill="var(--raju-skin)" />
                <circle cx="72" cy="-88" r="14" fill="var(--raju-skin)" />
                <circle cx="-73" cy="-88" r="6" fill="var(--raju-skin-shade)" />
                <circle cx="73" cy="-88" r="6" fill="var(--raju-skin-shade)" />
                <rect x="-72" y="-174" width="144" height="162" rx="68" fill="var(--raju-skin)" />
                {/* Distinctive swept pompadour hair */}
                <path
                  d="M-73 -104 C-82 -190 -24 -208 16 -196 C54 -186 84 -152 73 -104 C64 -138 38 -150 0 -148 C-34 -146 -60 -136 -73 -104 Z"
                  fill="var(--raju-hair)"
                />
                <path
                  d="M-36 -178 Q4 -192 38 -172"
                  fill="none"
                  stroke="var(--card)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity="0.16"
                />
                <circle cx="-46" cy="-64" r="13" fill="var(--primary)" opacity="0.14" />
                <circle cx="46" cy="-64" r="13" fill="var(--primary)" opacity="0.14" />
                <Brow x={-28} pose={pose.browL} />
                <Brow x={28} pose={pose.browR} />
                <Eye x={-28} open={pose.eyeL} px={pose.px} py={pose.py} />
                <Eye x={28} open={pose.eyeR} px={pose.px} py={pose.py} />
                <path
                  d="M-2 -84 Q-10 -65 0 -61 Q8 -60 8 -66"
                  fill="none"
                  stroke="var(--raju-skin-shade)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <Mouth shape={pose.mouth} />
              </g>
            </g>
          </g>

          <Limb x={272} y={320} arm={pose.right} side="r">
            <Hand shape={pose.handR} lines={lines} ticks={ticks} />
          </Limb>
          <Limb x={128} y={320} arm={pose.left} side="l">
            <Hand shape={pose.handL} lines={0} ticks={false} />
          </Limb>
        </g>
      </g>
    </svg>
  );
}
