import { ChevronDown, NotebookPen, Users } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { WAITER_NAME } from "@/lib/config";
import { useApp } from "@/lib/store";
import { restaurants } from "@/lib/api";
import { buildGroupShareUrl, createGroupOrderAsync } from "@/lib/group-order";
import { ContextualHint } from "../ContextualHint";
import { CartItems, Totals } from "../cart";

function useOrderSummary() {
  const cart = useApp((s) => s.cart);
  const count = cart.items.reduce((n, i) => n + i.quantity, 0);
  const subtotal = cart.items.reduce((n, i) => n + i.quantity * i.dish.price, 0);
  return {
    cart,
    count,
    subtotal,
    label: `Order · ${count} ${count === 1 ? "item" : "items"} · ₹${subtotal}`,
  };
}
function NotepadPage() {
  const navigate = useNavigate();
  const { cart, subtotal } = useOrderSummary();
  const user = useApp((s) => s.user);
  const profile = useApp((s) => s.profile);
  const busy = useApp((s) => s.busy);
  const send = useApp((s) => s.send);
  const setCartOpen = useApp((s) => s.setCartOpen);

  const handleStartGroup = async () => {
    const rest = restaurants.find((r) => r.id === cart.restaurantId);
    const session = await createGroupOrderAsync({
      hostName: user?.name || "Host",
      city: profile.city || "Bengaluru",
      restaurantId: cart.restaurantId,
      restaurantName: rest?.name ?? null,
      initialItems: cart.items.map((item) => ({
        dish: item.dish,
        quantity: item.quantity,
        restaurantName: rest?.name,
      })),
    });
    const url = buildGroupShareUrl(session);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Group order link copied! Opening your group table.");
    } catch {
      toast.success("Group order started!");
    }
    setCartOpen(false);
    await navigate({ to: "/group/$groupId", params: { groupId: session.id } });
  };

  return (
    <div className="notepad-page">
      {cart.items.length ? (
        <>
          <ContextualHint id="cart" />
          <p className="notepad-from">
            {restaurants.find((r) => r.id === cart.restaurantId)?.name}
          </p>
          <CartItems />
          <Totals subtotal={subtotal} />
          <button
            type="button"
            className="primary full"
            disabled={busy}
            onClick={() => {
              setCartOpen(false);
              void send("That's all, bill please");
            }}
          >
            Bring me the bill
          </button>
        </>
      ) : (
        <p className="notepad-empty">
          Nothing written down yet. Tell {WAITER_NAME} what you fancy and he’ll note it here.
        </p>
      )}
      <button
        type="button"
        className="secondary full"
        onClick={() => void handleStartGroup()}
      >
        <Users size={15} />
        Start group order with friends
      </button>
      <p className="notepad-promise">Nothing gets ordered without your say-so.</p>
    </div>
  );
}
/** The cart as the waiter's notepad: a collapsible panel beside him on large screens. */
export function NotepadCart() {
  const { label, cart } = useOrderSummary();
  const open = useApp((s) => s.cartOpen);
  const setOpen = useApp((s) => s.setCartOpen);
  const stamp = cart.items.map((i) => `${i.dish.id}x${i.quantity}`).join();
  return (
    <section className={`notepad ${open ? "open" : ""}`} aria-label="Your order notepad" data-tour="cart-panel">
      <button
        type="button"
        className="notepad-tab"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <NotebookPen size={16} />
        <span key={stamp} className="notepad-label">
          {label}
        </span>
        <ChevronDown size={15} />
      </button>
      {open && <NotepadPage />}
    </section>
  );
}
/** On phones the notepad is a pill that opens a bottom sheet. */
export function NotepadPill() {
  const { label, cart } = useOrderSummary();
  const open = useApp((s) => s.cartOpen);
  const setOpen = useApp((s) => s.setCartOpen);
  const stamp = cart.items.map((i) => `${i.dish.id}x${i.quantity}`).join();
  return (
    <>
      <button type="button" className="notepad-pill" onClick={() => setOpen(true)} data-tour="cart-panel-mobile">
        <NotebookPen size={16} />
        <span key={stamp} className="notepad-label">
          {label}
        </span>
      </button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="notepad-sheet">
          <DrawerTitle>Your order</DrawerTitle>
          <DrawerDescription className="sr-only">
            The dishes {WAITER_NAME} has written down, and the total so far.
          </DrawerDescription>
          <NotepadPage />
        </DrawerContent>
      </Drawer>
    </>
  );
}
