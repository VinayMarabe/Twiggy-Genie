import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ArrowLeft, ShieldCheck, Check, Clock, Heart, Trash2 } from "lucide-react";
import { api, restaurants } from "@/lib/api";
import { useApp } from "@/lib/store";
import { usePrefs } from "@/lib/prefs";
import { Logo, GenieLamp } from "./brand";
import { ContextualHint } from "./ContextualHint";
import { ProfileFields } from "./profile";
import { TopBar } from "./chat";
import { OrderTracker } from "./cart";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
export function AuthScreen({ signup = false }: { signup?: boolean }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const login = useApp((s) => s.login);
  const auth = useMutation({
    mutationFn: () => (signup ? api.register(name, email, password) : api.login(email, password)),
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
            if (signup && password !== confirmPassword) {
              setError("Those passwords don’t match yet.");
              return;
            }
            auth.mutate();
          }}
        >
          {signup && <>
            <label htmlFor="name">Your name</label>
            <input id="name" autoComplete="name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          </>}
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
            minLength={signup ? 8 : 1}
            placeholder={signup ? "At least 8 characters" : "Your password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {signup && <>
            <label htmlFor="confirm-password">Confirm password</label>
            <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </>}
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
        <p className="small muted">
          {signup ? "Already part of the magic?" : "New around here?"}{" "}
          <Link to={(signup ? "/login" : "/register") as any}>{signup ? "Log in" : "Create an account"}</Link>
        </p>
        <p className="micro muted">Your sign-in is protected by your Twiggy account.</p>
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
          <span className="small muted">Step {step + 1} of 4</span>
        </div>
        <div className="wizard-progress">
          <div style={{ width: `${((step + 1) / 4) * 100}%` }} />
        </div>
        <h1>
          {
            [
              "What’s your food philosophy?",
              "Let’s keep your food safe.",
              "Where should the magic arrive?",
              "How do you like it?",
            ][step]
          }
        </h1>
        <p className="muted">
          {
            [
              "Every delicious recommendation starts with your preferences.",
              "Tell us the ingredients you’d rather avoid.",
              "Your neighbourhood and budget help us pick just right.",
              "Choose your usual spice level and favourite cuisines.",
            ][step]
          }
        </p>
        <ProfileFields
          value={value}
          onChange={setValue}
          section={step === 0 ? "diet" : step === 1 ? "allergens" : step === 2 ? "address" : "taste"}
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
              if (step === 1 && !value.preferences.allergensConfirmed) {
                setError("Choose the allergens to avoid, or select No allergies so Raju knows you checked.");
              } else if (step < 3) {
                setError("");
                setStep(step + 1);
              } else if (!value.address.trim())
                setError("Add your delivery address so Genie knows where to send your meal.");
              else
                void saveProfile(value).then(() => {
                  finishOnboarding();
                  void navigate({ to: "/chat" });
                }).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not save your profile."));
            }}
          >
            {step === 3 ? "Meet your Genie" : "Continue"}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </main>
  );
}
export function ProfileScreen() {
  const { profile, saveProfile } = useApp();
  const { foodPreferences, update } = usePrefs();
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
          <label className="field-label" htmlFor="food-preferences">Food preferences for Raju</label>
          <textarea id="food-preferences" value={foodPreferences} maxLength={500} placeholder="e.g. I like mild desserts, avoid very oily food" onChange={(event) => update({ foodPreferences: event.target.value })} />
        </div>
      </main>
    </div>
  );
}
export function OrdersScreen() {
  const { orders, reorder, activeOrder, regulars, regularsLoading } = useApp();
  const loadOrders = useApp((s) => s.loadOrders);
  const loadRegulars = useApp((s) => s.loadRegulars);
  const saveRegular = useApp((s) => s.saveRegular);
  const removeRegular = useApp((s) => s.removeRegular);
  const orderRegulars = useApp((s) => s.orderRegulars);
  const [selected, setSelected] = useState<string | null>(null);
  const [regularRestaurantId, setRegularRestaurantId] = useState("");
  const navigate = useNavigate();
  const client = useQueryClient();
  useEffect(() => { void loadOrders(); void loadRegulars(); }, [loadOrders, loadRegulars]);
  const regularRestaurants = [...new Map(regulars.map((regular) => [
    regular.restaurantId,
    { id: regular.restaurantId, name: regular.restaurantName },
  ] as const)).values()];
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
        <ContextualHint id="reorder" active={orders.length > 0} />
        <section className="settings-card regulars-panel" aria-labelledby="regulars-heading">
          <div className="between">
            <div>
              <h2 id="regulars-heading">My regulars</h2>
              <p className="small muted">Saved favourites are checked against your current diet, allergens, and restaurant hours when you use them.</p>
            </div>
            <Heart size={18} />
          </div>
          {regularsLoading ? (
            <p className="muted small">Loading your regulars…</p>
          ) : regulars.length ? (
            <div className="regulars-list">
              {regulars.map((regular) => (
                <div className="regulars-row" key={regular.dishId}>
                  <div className="regulars-description">
                    <strong>{regular.name}</strong>
                    <span className="small muted">{regular.restaurantName}{regular.label ? ` · ${regular.label}` : ""}</span>
                    <span className="small">₹{regular.price}</span>
                  </div>
                  <label className="regulars-quantity small">
                    Qty
                    <input
                      key={`${regular.dishId}-${regular.quantity}`}
                      type="number"
                      min={1}
                      max={20}
                      defaultValue={regular.quantity}
                      aria-label={`Quantity of ${regular.name}`}
                      onBlur={(event) => {
                        const quantity = Number(event.currentTarget.value);
                        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
                          event.currentTarget.value = String(regular.quantity);
                          return;
                        }
                        if (quantity !== regular.quantity) void saveRegular(regular.dishId, quantity, regular.label);
                      }}
                    />
                  </label>
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`Remove ${regular.name} from regulars`}
                    onClick={() => void removeRegular(regular.dishId)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted small">No saved dishes yet. Tap the heart on a dish or order-history item to save one.</p>
          )}
          {regularRestaurants.length > 1 && (
            <label className="regulars-restaurant">
              Choose a restaurant
              <select value={regularRestaurantId} onChange={(event) => setRegularRestaurantId(event.target.value)}>
                <option value="">Select one</option>
                {regularRestaurants.map((restaurant) => (
                  <option value={restaurant.id} key={restaurant.id}>{restaurant.name}</option>
                ))}
              </select>
            </label>
          )}
          <button
            className="primary"
            type="button"
            disabled={!regulars.length || regularsLoading || (regularRestaurants.length > 1 && !regularRestaurantId)}
            onClick={() => {
              void navigate({ to: "/chat" });
              void orderRegulars(regularRestaurantId || regularRestaurants[0]?.id);
            }}
          >
            Order my regulars <ArrowRight size={16} />
          </button>
        </section>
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
                <div className="order-history-items">
                  {o.preview.items.map((item) => {
                    const isRegular = regulars.some((regular) => regular.dishId === item.dish.id);
                    return (
                      <div className="order-history-item" key={item.dish.id}>
                        <span>{item.quantity} × {item.dish.name}</span>
                        <button
                          className={`icon-button regular-heart ${isRegular ? "saved" : ""}`}
                          type="button"
                          aria-label={isRegular ? `Remove ${item.dish.name} from regulars` : `Add ${item.dish.name} to regulars`}
                          onClick={() => void (isRegular
                            ? removeRegular(item.dish.id)
                            : saveRegular(item.dish.id, item.quantity, "From an order"))}
                        >
                          <Heart size={15} fill={isRegular ? "currentColor" : "none"} />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <button
                  className="secondary"
                  onClick={() => {
                    void navigate({ to: "/chat" });
                    void reorder(o);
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
