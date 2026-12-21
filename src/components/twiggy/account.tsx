import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ArrowLeft, ShieldCheck, Sparkles, Check, Clock } from "lucide-react";
import { api, restaurants } from "@/lib/api";
import { useApp } from "@/lib/store";
import { Logo, GenieLamp } from "./brand";
import { ProfileFields } from "./profile";
import { TopBar } from "./chat";
import { OrderTracker } from "./cart";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
export function AuthScreen({ signup = false }: { signup?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const login = useApp((s) => s.login);
  const auth = useMutation({
    mutationFn: () => (signup ? api.signup(email, password) : api.login(email, password)),
    onSuccess: (user) => {
      login(user);
      void navigate({ to: signup ? "/onboarding" : "/chat" });
    },
    onError: (e) => setError(e.message),
  });
  return (
    <main className="auth-page">
      <Link to="/chat" className="brand-link">
        <Logo />
      </Link>
      <div className="auth-card">
        <GenieLamp large />
        <span className="eyebrow">GOOD FOOD. A LITTLE MAGIC.</span>
        <h1>{signup ? "Your next craving starts here." : "Welcome back, food lover."}</h1>
        <p className="muted">
          {signup
            ? "Let’s get to know your taste."
            : "A delicious little adventure is waiting for you."}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            auth.mutate();
          }}
        >
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            required
            minLength={6}
            placeholder="At least 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="primary full" disabled={auth.isPending}>
            {signup ? "Create account" : "Log in"}
            <ArrowRight size={17} />
          </button>
        </form>
        <div className="or-divider">
          <span />
          or keep it simple
          <span />
        </div>
        <button
          className="secondary full"
          onClick={() => {
            login({ id: "demo", email: "demo@twiggy.example", name: "Food lover" });
            void navigate({ to: signup ? "/onboarding" : "/chat" });
          }}
        >
          Continue as demo user <Sparkles size={16} />
        </button>
        <p className="small muted">
          {signup ? "Already part of the magic?" : "New around here?"}{" "}
          <Link to={signup ? "/login" : "/signup"}>{signup ? "Log in" : "Create an account"}</Link>
        </p>
        <p className="micro muted">
          This is a mock experience. No real account or payment is created.
        </p>
      </div>
      <div className="auth-footer">
        <ShieldCheck size={14} />
        Safe picks. Honest prices. Always your choice.
      </div>
    </main>
  );
}
export function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const { profile, saveProfile, finishOnboarding } = useApp();
  const [value, setValue] = useState(profile);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  return (
    <main className="onboarding-page">
      <Logo />
      <div className="onboarding-card">
        <div className="between">
          <span className="eyebrow">A LITTLE ABOUT YOU</span>
          <span className="small muted">Step {step + 1} of 3</span>
        </div>
        <div className="wizard-progress">
          <div style={{ width: `${((step + 1) / 3) * 100}%` }} />
        </div>
        <h1>
          {
            [
              "What’s your food philosophy?",
              "Let’s keep your food safe.",
              "Where should the magic arrive?",
            ][step]
          }
        </h1>
        <p className="muted">
          {
            [
              "Every delicious recommendation starts with your preferences.",
              "Tell us the ingredients you’d rather avoid.",
              "Your neighbourhood and budget help us pick just right.",
            ][step]
          }
        </p>
        <ProfileFields
          value={value}
          onChange={setValue}
          section={step === 0 ? "diet" : step === 1 ? "allergens" : "address"}
        />
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="wizard-actions">
          {step > 0 ? (
            <button className="secondary" onClick={() => setStep(step - 1)}>
              <ArrowLeft size={15} />
              Back
            </button>
          ) : (
            <span />
          )}
          <button
            className="primary"
            onClick={() => {
              if (step < 2) setStep(step + 1);
              else if (!value.address.trim())
                setError("Add your delivery address so Genie knows where to send your meal.");
              else
                void saveProfile(value).then(() => {
                  finishOnboarding();
                  void navigate({ to: "/chat" });
                });
            }}
          >
            {step === 2 ? "Meet your Genie" : "Continue"}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </main>
  );
}
export function ProfileScreen() {
  const { profile, saveProfile } = useApp();
  return (
    <div className="app-shell">
      <TopBar />
      <main className="settings-page">
        <Link to="/chat" className="back-link">
          <ArrowLeft size={16} />
          Back to Genie
        </Link>
        <div className="settings-heading">
          <span className="eyebrow">YOUR FOOD, YOUR RULES</span>
          <h1>
            Made for <em>you.</em>
          </h1>
          <p className="muted">A few little details. Better picks, every time.</p>
        </div>
        <div className="settings-card">
          <div className="between">
            <h2>Your preferences</h2>
            <span className="safe small">
              <Check size={14} />
              Saved automatically
            </span>
          </div>
          <ProfileFields value={profile} onChange={(p) => void saveProfile(p)} />
        </div>
      </main>
    </div>
  );
}
export function OrdersScreen() {
  const { orders, reorder, activeOrder } = useApp();
  const [selected, setSelected] = useState<string | null>(null);
  const navigate = useNavigate();
  const client = useQueryClient();
  const order = orders.find((o) => o.id === selected);
  return (
    <div className="app-shell">
      <TopBar />
      <main className="settings-page">
        <Link to="/chat" className="back-link">
          <ArrowLeft size={16} />
          Back to Genie
        </Link>
        <div className="settings-heading">
          <span className="eyebrow">A HISTORY OF HAPPY CRAVINGS</span>
          <h1>
            Your <em>orders.</em>
          </h1>
          <p className="muted">Good meals are worth remembering.</p>
        </div>
        {orders.length ? (
          <div className="order-list">
            {orders.map((o) => (
              <article className="order-history-card" key={o.id}>
                <button className="order-open" onClick={() => setSelected(o.id)}>
                  <div className="between">
                    <strong>
                      {restaurants.find((r) => r.id === o.preview.restaurantId)?.name ??
                        "Your meal"}
                    </strong>
                    <span className={`status-badge ${o.status === "CANCELLED" ? "cancelled" : ""}`}>
                      {o.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="muted small">
                    {o.preview.items.map((i) => `${i.quantity} × ${i.dish.name}`).join(", ")}
                  </p>
                  <div className="between small">
                    <span>
                      {new Date(o.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      · {o.id}
                    </span>
                    <strong>₹{o.preview.total}</strong>
                  </div>
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    reorder(o);
                    void navigate({ to: "/chat" });
                  }}
                >
                  Reorder <ArrowRight size={14} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="orders-empty">
            <GenieLamp large />
            <h2>Your delicious story starts here.</h2>
            <p className="muted">Your past orders will find a home here.</p>
            <Link className="primary" to="/chat">
              Find your next favourite <ArrowRight size={16} />
            </Link>
          </div>
        )}
      </main>
      <Dialog
        open={!!order}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Track your order</DialogTitle>
          <DialogDescription>Live updates for your delicious delivery.</DialogDescription>
          {order && <OrderTracker order={order} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
