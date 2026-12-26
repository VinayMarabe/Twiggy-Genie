import {
  ChefHat,
  CloudSun,
  Flame,
  Heart,
  IndianRupee,
  Languages,
  MessageCircle,
  Mic,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

const FEATURES = [
  {
    icon: Mic,
    title: "Voice-powered ordering",
    desc: "Talk hands-free with Raju using live speech recognition and natural spoken replies.",
  },
  {
    icon: Languages,
    title: "English & Hinglish support",
    desc: "Order naturally in English or Hinglish with bilingual voice output and live captions.",
  },
  {
    icon: MessageCircle,
    title: "Natural language multi-turn chat",
    desc: "Ask for “something light under ₹250”, then refine with “make it two” or “less spicy”.",
  },
  {
    icon: ShieldCheck,
    title: "Dietary & allergen guardrails",
    desc: "Veg, Jain, and allergen checks are enforced in backend services on every add and reorder.",
  },
  {
    icon: IndianRupee,
    title: "Budget & ₹2,000 safeguards",
    desc: "Set your meal budget and get explicit confirmation prompts before high-value or over-budget orders.",
  },
  {
    icon: Flame,
    title: "Spice & cuisine matching",
    desc: "Filter open restaurants by spice comfort, rating, cuisine, price, and distance-aware ETA.",
  },
  {
    icon: Users,
    title: "Group orders via shared link",
    desc: "Share a live /group link so friends add dishes under their name, then merge safely into one order.",
  },
  {
    icon: CloudSun,
    title: "Time-of-day & weather picks",
    desc: "Get smart starter prompts tailored to morning, lunch, snacks, dinner, late-night, and local weather.",
  },
  {
    icon: Heart,
    title: "Saved regulars & preference memory",
    desc: "Save your go-to dishes and reorder in one tap with fresh dietary and restaurant-hours checks.",
  },
  {
    icon: Sparkles,
    title: "Do it for me mode",
    desc: "Let Raju assemble a safe meal within your budget and still wait for your explicit yes.",
  },
  {
    icon: ChefHat,
    title: "Transparent tool-call trace",
    desc: "Inspect every live search, cart, and preview step in Kitchen Notes alongside dish safety badges.",
  },
  {
    icon: ReceiptText,
    title: "Order preview & live SSE tracking",
    desc: "Review a timed bill preview before confirming, then watch real-time kitchen-to-doorstep updates.",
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
