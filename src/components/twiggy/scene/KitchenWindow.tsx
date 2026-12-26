import { useState } from "react";
import { Check, ChefHat } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { restaurants } from "@/lib/api";
import { useApp } from "@/lib/store";
import { ContextualHint } from "../ContextualHint";
import { OrderTracker } from "../cart";

const LABEL = {
  PLACED: "Order placed",
  ACCEPTED: "Accepted",
  PREPARING: "Cooking now",
  OUT_FOR_DELIVERY: "On its way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
} as const;

/** The order ticket pinned at the top; tap it for the full tracker and delivery acknowledgement. */
export function KitchenWindow() {
  const orders = useApp((s) => s.orders);
  const activeOrder = useApp((s) => s.activeOrder);
  const acknowledgedOrders = useApp((s) => s.acknowledgedOrders);
  const acknowledgeOrder = useApp((s) => s.acknowledgeOrder);
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeOrders = orders.filter(
    (order) => order.status !== "DELIVERED" && order.status !== "CANCELLED",
  );
  const unreadDelivered = orders.filter(
    (order) => order.status === "DELIVERED" && !acknowledgedOrders.includes(order.id),
  );

  // Deduplicate active + unread delivered + unacknowledged activeOrder
  const candidates = [...activeOrders, ...unreadDelivered];
  if (
    activeOrder &&
    !acknowledgedOrders.includes(activeOrder.id) &&
    activeOrder.status !== "CANCELLED" &&
    !candidates.some((item) => item.id === activeOrder.id)
  ) {
    candidates.push(activeOrder);
  }

  if (!candidates.length) return null;

  const order = candidates.find((item) => item.id === selectedId) ?? candidates[0]!;
  const done = order.status === "DELIVERED";
  const unreadCount = unreadDelivered.length + (activeOrders.length > 0 ? 0 : 0);
  const restaurantName =
    restaurants.find((restaurant) => restaurant.id === order.preview.restaurantId)?.name ??
    "Restaurant";
  const firstItem = order.preview.items[0]?.dish.name ?? "Meal";
  const itemSummary =
    order.preview.items.length > 1
      ? `${firstItem} +${order.preview.items.length - 1}`
      : firstItem;

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen && order.status === "DELIVERED") {
      acknowledgeOrder(order.id);
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`kitchen-window ${done ? "done" : "live"}`}
          data-tour="order-tracker"
        >
          <span className="kitchen-hatch">
            <ChefHat size={16} />
            {unreadCount > 0 && (
              <span className="kitchen-badge" aria-label={`${unreadCount} unread delivery notification`}>
                {unreadCount}
              </span>
            )}
          </span>
          <span className="kitchen-text">
            <small>
              {restaurantName} · {itemSummary}
            </small>
            <small>Kitchen · {order.id}</small>
            <strong key={`${order.id}:${order.status}`}>
              {candidates.length > 1 && activeOrders.length > 1
                ? `${activeOrders.length} orders in progress`
                : LABEL[order.status]}
            </strong>
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="kitchen-popover" align="center">
        <ContextualHint id="tracking" />
        {candidates.length > 1 && (
          <div className="tracker-switcher" aria-label="Switch active order">
            {candidates.map((tracked, index) => {
              const restaurant =
                restaurants.find((row) => row.id === tracked.preview.restaurantId)?.name ??
                "Restaurant";
              const dish = tracked.preview.items[0]?.dish.name ?? "Meal";
              return (
                <button
                  key={tracked.id}
                  type="button"
                  aria-pressed={tracked.id === order.id}
                  onClick={() => setSelectedId(tracked.id)}
                >
                  {index + 1}. {restaurant} · {dish}
                </button>
              );
            })}
          </div>
        )}
        <div
          onTouchStart={(event) => {
            (event.currentTarget as HTMLDivElement).dataset.touchX = String(
              event.touches[0]?.clientX ?? 0,
            );
          }}
          onTouchEnd={(event) => {
            if (candidates.length < 2) return;
            const start = Number((event.currentTarget as HTMLDivElement).dataset.touchX ?? 0);
            const delta = (event.changedTouches[0]?.clientX ?? start) - start;
            if (Math.abs(delta) < 35) return;
            const currentIndex = candidates.findIndex((item) => item.id === order.id);
            const nextIndex =
              (currentIndex + (delta < 0 ? 1 : -1) + candidates.length) % candidates.length;
            setSelectedId(candidates[nextIndex]?.id ?? null);
          }}
        >
          <OrderTracker key={order.id} order={order} compact={candidates.length > 1} />
        </div>
        {order.status === "DELIVERED" && (
          <button
            type="button"
            className="primary full kitchen-ack-btn"
            onClick={() => {
              acknowledgeOrder(order.id);
              setOpen(false);
            }}
          >
            <Check size={15} />
            Got it · Dismiss notification
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
