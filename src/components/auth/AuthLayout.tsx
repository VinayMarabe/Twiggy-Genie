import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck, Sparkles, Utensils } from "lucide-react";
import { Logo } from "../twiggy/brand";
import { RajuCharacter } from "../Raju/RajuCharacter";

export function AuthLayout({
  signup,
  children,
}: {
  signup: boolean;
  children: ReactNode;
}) {
  return (
    <main className="auth-split-page">
      <div className="auth-split-shell">
        <section className="auth-split-aside" aria-label="About Twiggy Genie">
          <div className="auth-aside-sticky">
            <div className="auth-aside-top">
              <Link to="/" className="brand-link" aria-label="Twiggy Genie home">
                <Logo />
              </Link>
              <span className="auth-aside-pill">
                <Sparkles size={13} />
                AI Food Companion
              </span>
            </div>

            <div className="auth-aside-copy">
              <h1>
                {signup
                  ? "Your next delicious discovery starts here."
                  : "Welcome back, food lover!"}
              </h1>
              <p>
                {signup
                  ? "Create your account and let Raju help you find food you’ll love — tailored to your diet, spice level, and budget."
                  : "Your favourite food assistant is ready to help you discover something delicious."}
              </p>
              <div className="auth-aside-badges">
                <span>
                  <Utensils size={14} />
                  Voice &amp; chat discovery
                </span>
                <span>
                  <ShieldCheck size={14} />
                  Allergen-checked picks
                </span>
              </div>
            </div>

            <div className="auth-aside-stage">
              <div className="auth-aside-raju">
                <RajuCharacter state={signup ? "greeting" : "excited"} size="lg" />
              </div>
            </div>
          </div>
        </section>

        <section className="auth-split-form-col">
          <div className="auth-form-topbar">
            <Link to="/" className="auth-back-link">
              <ArrowLeft size={15} />
              Back to home
            </Link>
            <div className="auth-mode-tabs" role="tablist" aria-label="Authentication mode">
              <Link
                to="/login"
                className={!signup ? "active" : ""}
                role="tab"
                aria-selected={!signup}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className={signup ? "active" : ""}
                role="tab"
                aria-selected={signup}
              >
                Sign Up
              </Link>
            </div>
          </div>

          <div className="auth-mobile-raju" aria-hidden="true">
            <RajuCharacter state={signup ? "greeting" : "excited"} size="sm" />
            <span>Raju is ready at your table</span>
          </div>

          {children}

          <div className="auth-footer">
            <ShieldCheck size={14} />
            Safe picks. Honest prices. Always your choice.
          </div>
        </section>
      </div>
    </main>
  );
}
