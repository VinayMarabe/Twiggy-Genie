import { ChefHat } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useApp } from "@/lib/store";
import { OrderTracker } from "../cart";

const LABEL = {
  PLACED: "Order placed",
  ACCEPTED: "Accepted",
  PREPARING: "Cooking now",
  OUT_FOR_DELIVERY: "On its way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
} as const;
/** The order ticket pinned at the top; tap it for the full tracker. */
export function KitchenWindow() {
  const order = useApp((s) => s.activeOrder);
  if (!order) return null;
  const done = order.status === "DELIVERED" || order.status === "CANCELLED";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={`kitchen-window ${done ? "done" : "live"}`}>
          <span className="kitchen-hatch">
            <ChefHat size={16} />
          </span>
          <span className="kitchen-text">
            <small>Kitchen · {order.id}</small>
            <strong key={order.status}>{LABEL[order.status]}</strong>
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="kitchen-popover" align="center">
        <OrderTracker order={order} />
      </PopoverContent>
    </Popover>
  );
}
