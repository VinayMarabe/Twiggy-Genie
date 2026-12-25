import { useEffect, useState } from "react";
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ShieldCheck,
  MapPin,
  Clock,
  Check,
  ChefHat,
  Bike,
  Utensils,
  PackageCheck,
  X,
  Star,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { restaurants, statuses, canCancel, type OrderPreview, type Order } from "@/lib/api";
export function QuantityStepper({ id, quantity }: { id: string; quantity: number }) {
  const change = useApp((s) => s.quantity);
  return (
    <div className="stepper">
      <button aria-label="Decrease quantity" onClick={() => change(id, quantity - 1)}>
        <Minus size={13} />
      </button>
      <span>{quantity}</span>
      <button aria-label="Increase quantity" onClick={() => change(id, quantity + 1)}>
        <Plus size={13} />
      </button>
    </div>
  );
}
export function CartItems() {
  const cart = useApp((s) => s.cart);
  const change = useApp((s) => s.quantity);
  return (
    <div className="cart-items">
      {cart.items.map((i) => (
        <motion.div
          layout
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="cart-row"
          key={i.dish.id}
        >
          <img src={i.dish.image} alt={i.dish.name} />
          <div className="cart-item-text">
            <span className={`veg-dot ${i.dish.isVeg ? "" : "nonveg"}`} />
            <strong>{i.dish.name}</strong>
            <span className="muted small">₹{i.dish.price}</span>
            <QuantityStepper id={i.dish.id} quantity={i.quantity} />
          </div>
          <div className="cart-price">
            <strong>₹{i.dish.price * i.quantity}</strong>
            <button
              className="icon-button"
              aria-label={`Remove ${i.dish.name}`}
              onClick={() => change(i.dish.id, 0)}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
export function Totals({
  subtotal,
  deliveryFee = 35,
  taxes = Math.round(subtotal * 0.05),
}: {
  subtotal: number;
  deliveryFee?: number;
  taxes?: number;
}) {
  return (
    <div className="totals">
      <div>
        <span>Item total</span>
        <span>₹{subtotal}</span>
      </div>
      <div>
        <span>Delivery fee</span>
        <span>₹{deliveryFee}</span>
      </div>
      <div>
        <span>Taxes & charges</span>
        <span>₹{taxes}</span>
      </div>
      <div className="total">
        <strong>To pay</strong>
        <strong>₹{subtotal + deliveryFee + taxes}</strong>
      </div>
    </div>
  );
}
export function CartPreviewCard({ preview }: { preview: OrderPreview }) {
  const { confirm, pending, edit, send, orders, busy } = useApp();
  const [now, setNow] = useState(Date.now());
  const [ackBudget, setAckBudget] = useState(false);
  const [ackHighValue, setAckHighValue] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const seconds = Math.max(0, Math.ceil((preview.expiresAt - now) / 1000));
  const placed = orders.some((o) => o.preview.confirmationId === preview.confirmationId);
  const current = pending?.confirmationId === preview.confirmationId;
  const overBudget = preview.warnings.some((warning) => warning.toLowerCase().includes("budget"));
  const highValue = preview.total > 2000;
  return (
    <div className="preview-card">
      {placed ? (
        <div className="safe between">
          <strong>
            <Check size={17} /> Order placed ✓
          </strong>
          <span>₹{preview.total}</span>
        </div>
      ) : (
        <>
          <div className="between">
            <h3>Let’s make this delicious.</h3>
            <span className="tiny-chip">
              <Clock size={12} />
              {seconds
                ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
                : "Expired"}
            </span>
          </div>
          <p className="muted small">
            {restaurants.find((r) => r.id === preview.restaurantId)?.name}
          </p>
          {preview.items.map((i) => (
            <div className="preview-item" key={i.dish.id}>
              <span>{i.dish.name}</span>
              {current ? (
                <QuantityStepper
                  id={i.dish.id}
                  quantity={
                    useApp.getState().cart.items.find((x) => x.dish.id === i.dish.id)?.quantity ??
                    i.quantity
                  }
                />
              ) : (
                <span>× {i.quantity}</span>
              )}
              <strong>₹{i.dish.price * i.quantity}</strong>
            </div>
          ))}
          <Totals
            subtotal={preview.subtotal}
            deliveryFee={preview.deliveryFee}
            taxes={preview.taxes}
          />
          <p className="small">
            <Clock size={13} /> Arrives in ~{preview.etaMinutes} min
          </p>
          <p className="small muted">
            <MapPin size={13} /> {preview.address}
          </p>
          {preview.warnings.map((w) => (
            <p className="warning" key={w}>
              {w}
            </p>
          ))}
          {overBudget && (
            <label className="acknowledgement">
              <input type="checkbox" checked={ackBudget} onChange={(e) => setAckBudget(e.target.checked)} />
              I acknowledge this order is over my budget.
            </label>
          )}
          {highValue && (
            <label className="acknowledgement">
              <input type="checkbox" checked={ackHighValue} onChange={(e) => setAckHighValue(e.target.checked)} />I
              acknowledge this order is over ₹2,000.
            </label>
          )}
          {seconds && current ? (
            <div className="preview-actions">
              <button
                className="primary"
                data-tour="preview-confirm-button"
                disabled={busy || (overBudget && !ackBudget) || (highValue && !ackHighValue)}
                onClick={() => void confirm(ackBudget, ackHighValue)}
              >
                Confirm order <ArrowRight size={16} />
              </button>
              <button className="secondary" onClick={edit}>
                Edit
              </button>
            </div>
          ) : (
            <button className="secondary full" onClick={() => void send("Review my cart")}>
              Refresh preview
            </button>
          )}
          <p className="micro muted">
            {seconds ? "Preview valid for " : ""}
            {seconds
              ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
              : "Your preview expired or your cart changed. Please refresh."}
          </p>
        </>
      )}
    </div>
  );
}
export function OrderTracker({ order, compact = false }: { order: Order; compact?: boolean }) {
  const cancel = useApp((s) => s.cancel);
  const [rated, setRated] = useState(false);
  const index = statuses.indexOf(order.status as (typeof statuses)[number]);
  const icons = [ShoppingBag, Check, ChefHat, Bike, PackageCheck];
  const restaurantName = restaurants.find((restaurant) => restaurant.id === order.preview.restaurantId)?.name ?? "Your meal";
  const itemSummary = order.preview.items.map((item) => `${item.quantity} × ${item.dish.name}`).join(", ");
  const courierStops: Record<Order["status"], { x: number; y: number; progress: number }> = {
    PLACED: { x: 24, y: 82, progress: 0 },
    ACCEPTED: { x: 54, y: 74, progress: 0.12 },
    PREPARING: { x: 112, y: 61, progress: 0.34 },
    OUT_FOR_DELIVERY: { x: 224, y: 43, progress: 0.76 },
    DELIVERED: { x: 300, y: 30, progress: 1 },
    CANCELLED: { x: 24, y: 82, progress: 0 },
  };
  const courier = courierStops[order.status];
  return (
    <div className={`tracker ${compact ? "compact" : ""}`} data-tour="order-tracker">
      {order.status === "DELIVERED" && (
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${8 + i * 6}%`,
                animationDelay: `${(i % 4) * 0.05}s`,
                transform: `rotate(${i * 30}deg)`,
              }}
            >
              ✦
            </span>
          ))}
        </div>
      )}
      <div className="between">
        <span className="eyebrow safe">
          {order.status === "DELIVERED"
            ? "DELIVERED WITH LOVE"
            : order.status === "CANCELLED"
              ? "ORDER CANCELLED"
              : "YOUR MEAL IS ON ITS WAY"}
        </span>
        <span className="small muted">#{order.id.slice(0, 8)}</span>
      </div>
      <p className="small tracker-order-label"><strong>{restaurantName}</strong> · {itemSummary}</p>
      <h3>
        {order.status === "DELIVERED"
          ? "Enjoy every bite! 🎉"
          : order.status === "CANCELLED"
            ? "Until your next craving."
            : `Arriving in ~${Math.max(2, 32 - index * 7)} min`}
      </h3>
      {order.status !== "CANCELLED" && (
        <div className="courier-map" role="img" aria-label={`Illustrated route preview from ${restaurantName} to your drop-off. Courier progress is simulated.`}>
          <span className="courier-map-note">ROUTE PREVIEW Â· SIMULATED</span>
          <svg viewBox="0 0 320 112" preserveAspectRatio="none" aria-hidden="true">
            <path className="courier-road" d="M-12 90 C42 98 48 32 102 42 S155 98 208 64 258 20 334 26" />
            <path className="courier-road minor" d="M10 12 C52 24 96 13 132 -8 M168 122 C196 90 192 48 192 4 M258 124 C242 84 282 70 321 72" />
            <path className="courier-route" d="M18 84 C64 84 58 38 106 44 S158 91 208 62 260 26 302 30" />
            <path
              className="courier-route-done"
              d="M18 84 C64 84 58 38 106 44 S158 91 208 62 260 26 302 30"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - courier.progress * 100}
            />
            <circle className="courier-endpoint" cx="18" cy="84" r="6" />
            <circle className="courier-endpoint dropoff" cx="302" cy="30" r="6" />
          </svg>
          <span className="courier-map-place restaurant">Restaurant</span>
          <span className="courier-map-place dropoff">Drop-off</span>
          <span className="courier-map-rider" style={{ left: `${courier.x / 320 * 100}%`, top: `${courier.y / 112 * 100}%` }}>
            <Bike size={16} />
          </span>
        </div>
      )}
      {order.status !== "CANCELLED" && (
        <div
          className="tracking-steps"
          style={{ "--progress": `${Math.max(0, index) / (statuses.length - 1) * 100}%` } as React.CSSProperties}
        >
          {statuses.map((status, i) => {
            const Icon = icons[i] ?? Check;
            return (
              <div
                key={status}
                className={`tracking-step ${i <= index ? "complete" : ""} ${i === index ? "active" : ""}`}
              >
                <span>{i < index ? <Check size={15} /> : <Icon size={15} />}</span>
                <p>{status.replaceAll("_", " ").toLowerCase()}</p>
                {order.timestamps[status] && (
                  <time>
                    {new Date(order.timestamps[status] ?? 0).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                )}
              </div>
            );
          })}
        </div>
      )}
      {canCancel(order.status) ? (
        <button className="text-button muted" onClick={() => void cancel(order.id)}>
          Cancel order
        </button>
      ) : order.status !== "DELIVERED" && order.status !== "CANCELLED" ? (
        <span className="micro muted" title="Can't cancel once preparing">
          Can’t cancel once preparing
        </span>
      ) : null}
      {order.status === "DELIVERED" && (
        <div className="rating">
          <p>{rated ? "Thanks for sharing the love!" : "How was your meal?"}</p>
          {!rated &&
            [1, 2, 3, 4, 5].map((n) => (
              <button
                aria-label={`Rate ${n} stars`}
                key={n}
                onClick={() => {
                  setRated(true);
                  toast.success("Thanks for rating your meal!");
                }}
              >
                <Star size={20} />
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
