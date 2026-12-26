import { useState } from "react";
import { Check, Minus, Plus, ShieldCheck } from "lucide-react";
import type { Dish, ToolCall } from "@/lib/api";
import { DishCard, ToolTrace } from "../chat";

const demoDish: Dish = {
  id: "tour-preview-paneer-tikka",
  restaurantId: "tour-preview-restaurant",
  name: "Paneer Tikka",
  price: 289,
  isVeg: true,
  spiceLevel: 2,
  allergens: ["dairy"],
  prepMinutes: 18,
  rating: 4.7,
  jainFriendly: false,
  description: "Illustrative tour dish",
  image: "",
  restaurantName: "Sample Spice Kitchen",
  restaurantOpen: true,
};

const secondDemoDish: Dish = {
  ...demoDish,
  id: "tour-preview-dal",
  name: "Dal Tadka & Rice",
  price: 219,
  spiceLevel: 1,
  allergens: [],
  prepMinutes: 16,
  rating: 4.6,
  description: "Illustrative tour dish",
};

const demoTools: ToolCall[] = [
  {
    id: "tour-preview-tool-1",
    name: "search_restaurants",
    args: { city: "Your city", diet: "your saved preference" },
    result: { restaurants: [{ name: "Sample Spice Kitchen" }], checked: "availability and menu" },
    status: "success",
    durationMs: 180,
  },
  {
    id: "tour-preview-tool-2",
    name: "get_menu",
    args: { restaurantId: "preview-only" },
    result: { dishes: [{ name: "Paneer Tikka", safe: true }] },
    status: "success",
    durationMs: 95,
  },
];

function PreviewLabel() {
  return (
    <p className="tour-preview-label">
      <ShieldCheck size={13} />
      SIMULATED PREVIEW · DOES NOT CHANGE YOUR ORDER
    </p>
  );
}

function PreferencePreview() {
  return (
    <section className="tour-preview-panel" data-tour="tour-profile-preview" aria-label="Sample food preferences">
      <PreviewLabel />
      <div className="tour-pref-grid">
        <span><small>Diet</small><strong>Vegetarian</strong></span>
        <span><small>Allergens</small><strong>Peanuts</strong></span>
        <span><small>Spice</small><strong>Mild</strong></span>
        <span><small>Budget</small><strong>₹500</strong></span>
      </div>
      <p className="small muted">In your real account, recommendations and every saved dish are checked against your current profile.</p>
    </section>
  );
}

function DishPreview({ heart = false }: { heart?: boolean }) {
  return (
    <section className="tour-preview-panel" data-tour={heart ? "tour-heart-preview" : "tour-dishes-preview"}>
      <PreviewLabel />
      <div className="tour-dish-grid">
        <DishCard dish={demoDish} tourPreview />
        {!heart && <DishCard dish={secondDemoDish} tourPreview />}
      </div>
      {heart && <p className="small muted">Tap the sample heart to see its saved state. It only changes inside this preview.</p>}
    </section>
  );
}

function CartPreview() {
  const [paneerQty, setPaneerQty] = useState(1);
  const [dalQty, setDalQty] = useState(1);
  const subtotal = paneerQty * 289 + dalQty * 219;
  return (
    <section className="tour-preview-panel tour-cart-preview" data-tour="tour-cart-preview">
      <PreviewLabel />
      <p className="eyebrow">SAMPLE SPICE KITCHEN</p>
      <div className="tour-line-item">
        <span>Paneer Tikka</span>
        <div className="tour-mini-stepper">
          <button type="button" aria-label="Decrease sample Paneer Tikka" onClick={() => setPaneerQty((q) => Math.max(0, q - 1))}>
            <Minus size={12} />
          </button>
          <span>{paneerQty}</span>
          <button type="button" aria-label="Increase sample Paneer Tikka" onClick={() => setPaneerQty((q) => Math.min(5, q + 1))}>
            <Plus size={12} />
          </button>
        </div>
        <strong>₹{paneerQty * 289}</strong>
      </div>
      <div className="tour-line-item">
        <span>Dal Tadka &amp; Rice</span>
        <div className="tour-mini-stepper">
          <button type="button" aria-label="Decrease sample Dal Tadka" onClick={() => setDalQty((q) => Math.max(0, q - 1))}>
            <Minus size={12} />
          </button>
          <span>{dalQty}</span>
          <button type="button" aria-label="Increase sample Dal Tadka" onClick={() => setDalQty((q) => Math.min(5, q + 1))}>
            <Plus size={12} />
          </button>
        </div>
        <strong>₹{dalQty * 219}</strong>
      </div>
      <div className="tour-line-item tour-total"><span>Illustrative subtotal</span><strong>₹{subtotal}</strong></div>
      <p className="small muted">Try +/- above. This sample is isolated from your real cart, which stays untouched.</p>
    </section>
  );
}

function CheckoutPreview() {
  return (
    <section className="tour-preview-panel" data-tour="tour-checkout-preview">
      <PreviewLabel />
      <div className="tour-checkout-card">
        <div><span>Sample meal</span><strong>₹289</strong></div>
        <div><span>Delivery &amp; taxes</span><strong>₹40</strong></div>
        <div className="tour-total"><span>Illustrative total</span><strong>₹329</strong></div>
        <p><ShieldCheck size={15} /> A real order needs a fresh preview and your explicit confirmation afterward.</p>
        <button type="button" className="primary full" disabled>Confirm sample · not an order</button>
      </div>
    </section>
  );
}

function TrackingPreview() {
  return (
    <section className="tour-preview-panel" data-tour="tour-tracking-preview">
      <PreviewLabel />
      <ol className="tour-timeline">
        {["Order placed", "Kitchen accepted", "Preparing your meal", "On its way", "Delivered"].map((stage, index) => (
          <li className={index < 3 ? "complete" : ""} key={stage}>
            <span>{index < 3 ? <Check size={12} /> : index + 1}</span>{stage}
          </li>
        ))}
      </ol>
    </section>
  );
}

function OrdersPreview() {
  return (
    <section className="tour-preview-panel" data-tour="tour-orders-preview">
      <PreviewLabel />
      <div className="tour-order-card">
        <div><span>Sample past order · Sample Spice Kitchen</span><strong>Paneer Tikka · ₹289</strong></div>
        <button type="button" className="secondary" disabled>Reorder preview</button>
      </div>
      <p className="small muted">A real reorder rebuilds your cart and rechecks today’s diet, allergens, and restaurant availability.</p>
    </section>
  );
}

function KitchenPreview() {
  return (
    <section className="tour-preview-panel" data-tour="tour-kitchen-preview">
      <PreviewLabel />
      <p className="small muted">Example of the checks Raju can show. These sample entries do not come from or call the backend.</p>
      <ToolTrace tools={demoTools} />
      <div className="tour-safety-note"><ShieldCheck size={15} /> Safety blocks are shown here too.</div>
    </section>
  );
}

export function TourPreview({ step }: { step: number }) {
  if (step === 2) return <PreferencePreview />;
  if (step === 3) return <DishPreview />;
  if (step === 4) return <CartPreview />;
  if (step === 5) return <DishPreview heart />;
  if (step === 6) return <CheckoutPreview />;
  if (step === 7) return <TrackingPreview />;
  if (step === 8) return <OrdersPreview />;
  if (step === 9) return <KitchenPreview />;
  return null;
}

export function TourChecklist({
  visited,
  onReview,
}: {
  visited: number[];
  onReview: (step: number) => void;
}) {
  const topics = [
    [2, "Food preferences & safety"],
    [3, "Dish recommendations"],
    [4, "Your cart"],
    [5, "Save a regular"],
    [6, "Review & confirm"],
    [7, "Order tracking"],
    [8, "Orders & reorder"],
    [9, "Kitchen activity"],
  ] as const;
  return (
    <section className="tour-checklist" aria-label="Tour topics to revisit">
      <p className="eyebrow">FEATURE GUIDE · REVIEW ANY TIME</p>
      <p className="small muted">Checkmarks mean you have viewed that tour topic, not that you have used the feature.</p>
      {topics.map(([index, label]) => (
        <div className="tour-checklist-row" key={index}>
          <span>{visited.includes(index) ? <Check size={14} /> : "○"} {label}</span>
          <button type="button" className="text-button" onClick={() => onReview(index)}>Review</button>
        </div>
      ))}
    </section>
  );
}
