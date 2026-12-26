import { useState } from "react";
import { RajuCharacter } from "../Raju/RajuCharacter";

const DEMO_STATES = [
  { id: "greeting", label: "Greeting" },
  { id: "listening", label: "Listening" },
  { id: "thinking", label: "Thinking" },
  { id: "recommending", label: "Recommending" },
  { id: "success", label: "Order Confirmed" },
] as const;

export function MeetRaju() {
  const [rajuState, setRajuState] = useState<(typeof DEMO_STATES)[number]["id"]>("greeting");

  return (
    <section id="meet-raju" className="landing-section landing-raju-section">
      <div className="landing-raju-card">
        <div className="landing-raju-preview">
          <div className="landing-raju-stage">
            <RajuCharacter state={rajuState} size="lg" />
          </div>
        </div>
        <div className="landing-raju-copy">
          <span className="landing-pill">Meet your AI waiter</span>
          <h2>Say hello to Raju</h2>
          <p className="muted">
            Raju understands what you&apos;re craving and helps you discover food through
            natural conversation. He keeps track of your diet, checks allergens behind the
            scenes, and never places an order without your explicit yes.
          </p>
          <div className="landing-state-pills" role="group" aria-label="Preview Raju expressions">
            {DEMO_STATES.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`chip ${rajuState === s.id ? "active-chip" : ""}`}
                aria-pressed={rajuState === s.id}
                onClick={() => setRajuState(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
