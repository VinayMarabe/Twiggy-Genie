import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Logo } from "../twiggy/brand";

export function CTASection() {
  return (
    <section className="landing-section">
      <div className="landing-cta-banner">
        <div>
          <h2>Ready to satisfy your cravings?</h2>
          <p className="muted">
            Create your account in seconds and let Raju find your next favourite meal.
          </p>
        </div>
        <div className="landing-cta-actions">
          <Link to="/register" className="primary landing-cta-lg">
            Get Started
            <ArrowRight size={17} />
          </Link>
          <Link to="/login" className="secondary landing-cta-lg">
            Sign In
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="landing-footer">
      <div className="landing-footer-inner">
        <div className="landing-footer-brand">
          <Logo />
          <p className="small muted">
            Your personal AI food companion — safe picks, honest prices, and always your
            choice.
          </p>
        </div>
        <div className="landing-footer-cols">
          <div>
            <strong>Product</strong>
            <a href="#how-it-works">About</a>
            <a href="#features">Features</a>
            <a href="#meet-raju">Meet Raju</a>
          </div>
          <div>
            <strong>Account</strong>
            <Link to="/login">Sign In</Link>
            <Link to="/register">Sign Up</Link>
          </div>
          <div>
            <strong>Trust &amp; Info</strong>
            <a href="#features">Dietary Safety</a>
            <span className="small muted">Privacy &amp; Terms shown at sign-up</span>
            <span className="small muted">Contact via your Twiggy account</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
