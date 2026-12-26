import { Link } from "@tanstack/react-router";
import { ArrowRight, Flame, Mic, ShieldCheck, Sparkles, Star } from "lucide-react";
import { Logo } from "../twiggy/brand";
import { RajuCharacter } from "../Raju/RajuCharacter";

export function LandingNav() {
  return (
    <header className="landing-nav">
      <Link to="/" className="brand-link" aria-label="Twiggy Genie home">
        <Logo />
      </Link>
      <nav className="landing-nav-links" aria-label="Landing navigation">
        <a href="#how-it-works">How it works</a>
        <a href="#features">Features</a>
        <a href="#meet-raju">Meet Raju</a>
      </nav>
      <div className="landing-nav-actions">
        <Link to="/login" className="secondary landing-nav-btn">
          Sign In
        </Link>
        <Link to="/register" className="primary landing-nav-btn">
          Start Ordering
        </Link>
      </div>
    </header>
  );
}

export function HeroSection() {
  return (
    <section className="landing-hero">
      <div className="landing-hero-copy">
        <span className="landing-pill">
          <Sparkles size={13} />
          Voice &amp; chat AI food companion
        </span>
        <h1>Your cravings. Your AI food genie.</h1>
        <p className="landing-hero-sub">
          Meet Raju, your personal AI food assistant. Just tell him what you&apos;re
          craving, and discover delicious food that matches your taste, budget and
          preferences.
        </p>
        <div className="landing-hero-ctas">
          <Link to="/register" className="primary landing-cta-lg">
            Start Ordering
            <ArrowRight size={17} />
          </Link>
          <a href="#meet-raju" className="secondary landing-cta-lg">
            Meet Raju
          </a>
        </div>
        <div className="landing-trust-row">
          <span>
            <ShieldCheck size={15} />
            Allergen &amp; diet guardrails
          </span>
          <span>
            <Mic size={15} />
            Voice or text ordering
          </span>
          <span>
            <Star size={15} />
            Explicit bill confirmation
          </span>
        </div>
      </div>

      <div className="landing-hero-visual">
        <div className="landing-hero-stage">
          <div className="landing-raju-wrap">
            <RajuCharacter state="greeting" size="lg" />
          </div>
          <div className="landing-float-card landing-float-top">
            <span className="veg-dot" />
            <div>
              <strong>Veg Dum Biryani</strong>
              <small>The Spice Kitchen · ₹279</small>
            </div>
            <span className="safe micro">Safe</span>
          </div>
          <div className="landing-float-card landing-float-bottom">
            <Flame size={14} className="landing-flame" />
            <div>
              <strong>&ldquo;Mild paneer under ₹300&rdquo;</strong>
              <small>Matched to your spice &amp; budget</small>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
