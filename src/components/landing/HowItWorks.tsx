import { CheckCircle2, MessageSquareText, ShoppingBag, UtensilsCrossed } from "lucide-react";

const STEPS = [
  {
    num: "01",
    icon: MessageSquareText,
    title: "Tell Raju what you’re craving",
    desc: "Speak naturally or type in English, Hindi, or Hinglish — mention your mood, budget, or time.",
  },
  {
    num: "02",
    icon: UtensilsCrossed,
    title: "Get personalised food recommendations",
    desc: "Raju filters dishes by your diet, allergens, and spice level so every pick is safe for you.",
  },
  {
    num: "03",
    icon: ShoppingBag,
    title: "Explore dishes and add them to your cart",
    desc: "Compare prices, ratings, and prep times on clean dish cards, or save favourites as regulars.",
  },
  {
    num: "04",
    icon: CheckCircle2,
    title: "Review your order and confirm",
    desc: "Inspect the paper bill, ETA, and budget check first — nothing is placed without your explicit yes.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="landing-section">
      <div className="landing-section-head">
        <h2>How Twiggy Genie works</h2>
        <p className="muted">
          From craving to doorstep in four transparent, guided steps.
        </p>
      </div>
      <div className="landing-steps-grid">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <article className="landing-step-card" key={step.num}>
              <div className="landing-step-top">
                <span className="landing-step-icon">
                  <Icon size={20} />
                </span>
                <span className="landing-step-num">{step.num}</span>
              </div>
              <h3>{step.title}</h3>
              <p className="muted">{step.desc}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
