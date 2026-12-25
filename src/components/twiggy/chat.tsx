import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Flame,
  Clock,
  Star,
  ShieldCheck,
  ChevronDown,
  Check,
  LoaderCircle,
  Copy,
  ReceiptText,
  LogOut,
  UserRound,
  Plus,
  Sparkles,
  Heart,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { blockedReason, isRestaurantOpenAt, restaurants, type Dish, type ToolCall } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { WAITER_NAME } from "@/lib/config";
import { Logo } from "./brand";
import { ProfileStrip } from "./profile";
import { QuantityStepper } from "./cart";
export function TopBar() {
  const { user, logout, requestTourReplay } = useApp();
  const navigate = useNavigate();
  return (
    <>
      <header className="topbar">
        <Link to="/chat" className="brand-link" aria-label="Twiggy Genie home">
          <Logo />
        </Link>
        <span className="topbar-note">
          <span className="online-dot" />A little magic for every craving
        </span>
        <nav>
          <Link to="/orders" className="orders-link">
            <ReceiptText size={17} />
            Orders
          </Link>
          <span className="nav-divider" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="avatar-button" aria-label="Account menu">
                {(user?.name ?? "Food lover").slice(0, 1).toUpperCase()}
                <ChevronDown size={12} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link to="/profile">
                  <UserRound size={15} />
                  Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => {
                requestTourReplay();
                void navigate({ to: "/chat" });
              }}>
                <Sparkles size={15} />
                Take a tour
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/login" onClick={() => logout()}>
                  <LogOut size={15} />
                  Log out
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
      </header>
      <div className="profile-bar">
        <ProfileStrip />
        <span className="profile-bar-hint">
          <ShieldCheck size={13} />
          Your food, your rules.
        </span>
      </div>
    </>
  );
}
function ToolRow({ tool }: { tool: ToolCall }) {
  const [open, setOpen] = useState(false);
  const summary =
    Array.isArray(tool.result)
      ? `${tool.result.length} ${tool.result.length === 1 ? "result" : "results"}`
      : tool.result && typeof tool.result === "object"
      ? Object.entries(tool.result)
          .map(([k, v]) => {
            if (Array.isArray(v)) return `${k}: ${v.length}`;
            if (v && typeof v === "object") return `${k}: details`;
            return `${k}: ${String(v)}`;
          })
          .join(" · ")
      : "Working on it…";
  return (
    <div className={`tool-row ${tool.status}`}>
      <button className="tool-toggle" onClick={() => setOpen(!open)}>
        {tool.status === "running" ? (
          <LoaderCircle className="spin" size={13} />
        ) : tool.status === "error" || tool.status === "blocked" ? (
          <ShieldCheck size={13} />
        ) : (
          <Check size={13} />
        )}
        <code>{tool.name}</code>
        <span className="tool-summary">{summary}</span>
        <span>{tool.durationMs ? `${tool.durationMs}ms` : ""}</span>
        <ChevronDown size={12} />
      </button>
      {open && (
        <div className="tool-json">
          <button
            className="icon-button"
            aria-label="Copy tool details"
            onClick={() => {
              void navigator.clipboard.writeText(
                JSON.stringify({ input: tool.args, output: tool.result }, null, 2),
              );
              toast.success("Copied tool details");
            }}
          >
            <Copy size={14} />
          </button>
          <pre>{JSON.stringify({ input: tool.args, output: tool.result }, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
export function ToolTrace({ tools }: { tools: ToolCall[] }) {
  const [expanded, setExpanded] = useState(false);
  if (!tools.length) return null;
  return (
    <div className="tool-trace" data-tour="tool-trace">
      {tools.length > 1 ? (
        <>
          <button className="tools-group" onClick={() => setExpanded(!expanded)}>
            <Sparkles size={13} />
            {WAITER_NAME} used {tools.length} tools
            <ChevronDown size={12} />
          </button>
          {expanded && tools.map((t) => <ToolRow key={t.id} tool={t} />)}
        </>
      ) : (
        tools.map((t) => <ToolRow key={t.id} tool={t} />)
      )}
    </div>
  );
}
export function DishCard({ dish, tourPreview = false }: { dish: Dish; tourPreview?: boolean }) {
  const [previewRegular, setPreviewRegular] = useState(false);
  const { cart, send, setDetail, profile, busy, regulars, saveRegular, removeRegular } = useApp();
  const currentTime = usePrefs((state) => state.currentTime);
  const item = cart.items.find((i) => i.dish.id === dish.id);
  const isRegular = tourPreview ? previewRegular : regulars.some((regular) => regular.dishId === dish.id);
  const restaurant = restaurants.find((r) => r.id === dish.restaurantId);
  const open = restaurant ? isRestaurantOpenAt(restaurant, currentTime) : dish.restaurantOpen !== false;
  const closed = !open;
  const reason = tourPreview ? null : blockedReason(dish, profile, currentTime);
  const restaurantName = dish.restaurantName ?? restaurant?.name ?? "Restaurant";
  const openHours = dish.restaurantOpenHours ?? restaurant?.openHours;
  const cardItem = tourPreview ? null : item;
  return (
    <article className={`dish-card ${!tourPreview && closed ? "closed" : ""} ${tourPreview ? "tour-preview-card" : ""}`}>
      <button
        className="dish-body"
        disabled={tourPreview}
        onClick={() => { if (!tourPreview) setDetail(dish); }}
        aria-label={`View ${dish.name}`}
      >
        <div className="dish-photo">
          {tourPreview ? (
            <span className="tour-food-art" aria-hidden="true">{dish.isVeg ? "🥘" : "🍛"}</span>
          ) : (
            <img
              src={dish.image}
              alt={dish.name}
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          )}
          <span className={`veg-dot ${dish.isVeg ? "" : "nonveg"}`} />
          {!tourPreview && closed && <span className="closed-label">Closed · hours {openHours ?? "unavailable"}</span>}
        </div>
        <div className="dish-info">
          <span className="micro muted">{restaurantName}</span>
          <h3>{dish.name}</h3>
          <div className="dish-meta">
            <strong>₹{dish.price}</strong>
            <span className="spice">
              {Array.from({ length: dish.spiceLevel }, (_, i) => (
                <Flame size={12} key={i} />
              ))}
            </span>
            <span>
              <Star size={12} />
              {dish.rating.toFixed(1)}
            </span>
          </div>
          <p className="small muted">
            <Clock size={12} />
            {dish.etaMinutes ?? dish.prepMinutes + 6} min
          </p>
          {tourPreview && <span className="tour-card-note">Preview only · {dish.allergens.length ? `Contains ${dish.allergens.join(", ")}` : "Allergen details shown"}</span>}
        </div>
      </button>
      <div className="dish-footer">
        <span className={reason ? "micro muted" : "safe micro"}>
          {tourPreview ? (
            "Sample · not added"
          ) : reason ? (
            "Unavailable for you"
          ) : (
            <>
              Safe for you <Check size={11} />
            </>
          )}
        </span>
        <button
          className={`icon-button regular-heart ${isRegular ? "saved" : ""}`}
          type="button"
          data-tour="regulars-heart"
          aria-label={isRegular ? `Remove ${dish.name} from regulars` : `Add ${dish.name} to regulars`}
          title={isRegular ? "Remove from regulars" : "Add to regulars"}
          onClick={() => {
            if (tourPreview) setPreviewRegular((saved) => !saved);
            else void (isRegular ? removeRegular(dish.id) : saveRegular(dish.id));
          }}
        >
          <Heart size={15} fill={isRegular ? "currentColor" : "none"} />
        </button>
        {tourPreview ? (
          <button type="button" className="add-button" disabled>Preview</button>
        ) : cardItem ? (
          <QuantityStepper id={dish.id} quantity={cardItem.quantity} />
        ) : (
          <button
            className="add-button"
            disabled={!!reason || busy}
            onClick={() => void send(`Add ${dish.name}`)}
          >
            Add <Plus size={14} />
          </button>
        )}
      </div>
    </article>
  );
}
