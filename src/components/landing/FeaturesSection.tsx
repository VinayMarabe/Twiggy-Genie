import {
  ChefHat,
  Flame,
  Heart,
  IndianRupee,
  MessageCircle,
  Mic,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";

const FEATURES = [
  {
    icon: Mic,
    title: "Voice-powered food discovery",
    desc: "Talk hands-free with Raju using live speech recognition and natural spoken replies.",
  },
  {
    icon: MessageCircle,
    title: "Natural language ordering",
    desc: "Ask for “something light under ₹250” or “less spicy biryani” without digging through menus.",
  },
  {
    icon: ShieldCheck,
    title: "Dietary & allergen safety",
    desc: "Vegetarian, Jain-friendly, and allergen guardrails are checked on every recommendation and reorder.",
  },
  {
    icon: IndianRupee,
    title: "Budget-based discovery",
    desc: "Set your usual meal budget and get clear alerts before any order goes over.",
  },
  {
    icon: Flame,
    title: "Spice preference matching",
    desc: "Filter dishes to match your mild, medium, or spicy comfort level.",
  },
  {
    icon: ChefHat,
    title: "Transparent dish cards",
    desc: "See price, restaurant hours, prep ETA, spice rating, and safety status at a glance.",
  },
  {
    icon: Heart,
    title: "Saved favourites & regulars",
    desc: "Heart dishes you love and reorder your regulars in one tap with fresh safety checks.",
  },
  {
    icon: ReceiptText,
    title: "Order preview & live tracking",
    desc: "Review a clear bill before confirming, then follow kitchen-to-doorstep progress.",
  },
];

export function FeaturesSection() {
  return (
    <section id="features" className="landing-section">
      <div className="landing-section-head">
        <h2>Everything you need to order with confidence</h2>
        <p className="muted">
          Built around real dietary safety, clear pricing, and conversational speed.
        </p>
      </div>
      <div className="landing-features-grid">
        {FEATURES.map((f) => {
          const Icon = f.icon;
          return (
            <article className="landing-feature-card" key={f.title}>
              <span className="landing-feature-icon">
                <Icon size={19} />
              </span>
              <h3>{f.title}</h3>
              <p className="muted">{f.desc}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
