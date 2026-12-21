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
  const [ack, setAck] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const seconds = Math.max(0, Math.ceil((preview.expiresAt - now) / 1000));
  const placed = orders.some((o) => o.preview.confirmationId === preview.confirmationId);
  const current = pending?.confirmationId === preview.confirmationId;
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
          {preview.total > 2000 && (
            <label className="acknowledgement">
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />I
              acknowledge this order is over ₹2,000.
            </label>
          )}
          {seconds && current ? (
            <div className="preview-actions">
              <button
                className="primary"
                disabled={busy || (preview.total > 2000 && !ack)}
                onClick={() => void confirm(ack)}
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
  return (
    <div className={`tracker ${compact ? "compact" : ""}`}>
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
        <span className="small muted">{order.id}</span>
      </div>
      <h3>
        {order.status === "DELIVERED"
          ? "Enjoy every bite! 🎉"
          : order.status === "CANCELLED"
            ? "Until your next craving."
            : `Arriving in ~${Math.max(2, 32 - index * 7)} min`}
      </h3>
      {order.status !== "CANCELLED" && (
        <div className="tracking-steps">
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
        <button className="text-button muted" onClick={() => void cancel()}>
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
