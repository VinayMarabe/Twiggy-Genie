import { Sparkles } from "lucide-react";
export function GenieLamp({ large = false }: { large?: boolean }) {
  return (
    <div className={large ? "lamp-scene" : "lamp-mark"} aria-hidden="true">
      <svg viewBox="0 0 160 140" fill="none">
        <path
          d="M45 68c-10-16-26-11-24-1 2 11 20 14 29 10"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M44 71c4 27 26 36 53 27 11-4 18-12 22-21l27-17-31 1c-12-12-55-11-71 10Z"
          fill="currentColor"
        />
        <path
          d="M55 66c19-10 43-10 57-3"
          stroke="var(--background)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M74 96v14m-13 4h39" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
        <path
          d="M71 47c-14-18 20-19 4-37m12 39c17-16-8-20 4-31"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          opacity=".5"
        />
        <path d="m122 17 2 8 8 2-8 2-2 8-2-8-8-2 8-2 2-8Z" fill="currentColor" />
      </svg>
      {large && (
        <>
          <span className="orbit o-one">✦</span>
          <span className="orbit o-two">✧</span>
          <span className="orbit o-three">✦</span>
        </>
      )}
    </div>
  );
}
export function Logo() {
  return (
    <span className="logo">
      <GenieLamp />
      <span>
        Twiggy <em>Genie</em>
      </span>
    </span>
  );
}
export function GenieAvatar() {
  return (
    <span className="genie-avatar">
      <Sparkles size={17} />
    </span>
  );
}
