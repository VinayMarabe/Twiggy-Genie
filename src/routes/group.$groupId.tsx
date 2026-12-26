import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Check, Copy, Plus, Sparkles, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/twiggy/brand";
import {
  blockedReason,
  dishes,
  restaurants,
  type Dish,
} from "@/lib/api";
import {
  addGroupItemAsync,
  buildGroupShareUrl,
  fetchGroupOrder,
  getGroupOrder,
  markGroupMergedAsync,
  removeGroupItemAsync,
  type GroupOrderSession,
} from "@/lib/group-order";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/group/$groupId")({
  component: GroupOrderPage,
});

const SAMPLE_FRIENDS = ["Ananya", "Rohan", "Meera", "Kabir"];

function GroupOrderPage() {
  const { groupId } = Route.useParams();
  const navigate = useNavigate();
  const profile = useApp((s) => s.profile);
  const user = useApp((s) => s.user);
  const add = useApp((s) => s.add);
  const [session, setSession] = useState<GroupOrderSession | null>(() => {
    const seed =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("seed")
        : null;
    return getGroupOrder(groupId, seed);
  });
  const [participantName, setParticipantName] = useState(() => user?.name || "Friend");
  const [copied, setCopied] = useState(false);
  const [merging, setMerging] = useState(false);

  useEffect(() => {
    const seed = new URLSearchParams(window.location.search).get("seed");
    let active = true;
    const refresh = () => {
      void fetchGroupOrder(groupId, seed).then((data) => {
        if (active && data) setSession(data);
      });
    };
    refresh();
    const timer = setInterval(refresh, 3000);
    const onStorage = (event: StorageEvent) => {
      if (event.key === "twiggy:group-orders") {
        setSession(getGroupOrder(groupId, seed));
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("storage", onStorage);
    };
  }, [groupId]);

  const availableDishes = useMemo(() => {
    if (!session) return [];
    const openRestaurants = new Set(restaurants.filter((r) => r.isOpen).map((r) => r.id));
    return dishes.filter((dish) => {
      if (session.restaurantId) return dish.restaurantId === session.restaurantId;
      return openRestaurants.has(dish.restaurantId);
    });
  }, [session]);

  const groupedByPerson = useMemo(() => {
    if (!session) return [];
    const map = new Map<string, { items: typeof session.items; subtotal: number }>();
    for (const item of session.items) {
      const entry = map.get(item.participantName) ?? { items: [], subtotal: 0 };
      entry.items.push(item);
      entry.subtotal += item.price * item.quantity;
      map.set(item.participantName, entry);
    }
    return [...map.entries()];
  }, [session]);

  const totalAmount = useMemo(
    () => (session ? session.items.reduce((sum, i) => sum + i.price * i.quantity, 0) : 0),
    [session],
  );

  const shareUrl = useMemo(() => (session ? buildGroupShareUrl(session) : ""), [session]);

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Group link copied — share it with friends!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.info("Copy the link from the box above.");
    }
  };

  const handleAddDish = async (dish: Dish, who?: string) => {
    if (!session) return;
    const restaurantName =
      restaurants.find((r) => r.id === dish.restaurantId)?.name ?? "Restaurant";
    try {
      const updated = await addGroupItemAsync(session.id, {
        participantName: (who ?? participantName).trim() || "Friend",
        dish,
        restaurantName,
        quantity: 1,
      });
      if (updated) {
        setSession(updated);
        toast.success(`Added ${dish.name} for ${(who ?? participantName).trim() || "Friend"}`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add dish.");
    }
  };

  const handleSimulateFriend = () => {
    if (!availableDishes.length) return;
    const current = participantName.trim().toLowerCase();
    const candidates = SAMPLE_FRIENDS.filter((name) => name.toLowerCase() !== current);
    const pool = candidates.length ? candidates : SAMPLE_FRIENDS;
    const friend = pool[Math.floor(Math.random() * pool.length)];
    const pick = availableDishes[Math.floor(Math.random() * availableDishes.length)];
    void handleAddDish(pick, friend);
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!session) return;
    const updated = await removeGroupItemAsync(session.id, itemId);
    if (updated) setSession(updated);
  };

  const handleMergeAndPreview = async () => {
    if (!session || !session.items.length || merging) return;
    setMerging(true);
    try {
      let skippedCount = 0;
      const targetRestaurantId = session.restaurantId ?? session.items[0].restaurantId;

      if (useApp.getState().cart.restaurantId && useApp.getState().cart.restaurantId !== targetRestaurantId) {
        useApp.setState({ cart: { restaurantId: null, items: [] }, pending: null });
      }

      for (const item of session.items) {
        const dish = dishes.find((d) => d.id === item.dishId);
        if (!dish || dish.restaurantId !== targetRestaurantId) {
          skippedCount += 1;
          continue;
        }
        const blocked = blockedReason(dish, profile);
        if (blocked) {
          skippedCount += 1;
          continue;
        }
        if (!add(dish, item.quantity)) {
          skippedCount += 1;
        }
      }

      await markGroupMergedAsync(session.id);
      useApp.setState({ cartOpen: true, seated: true });

      if (skippedCount > 0) {
        toast.warning(
          `Merged safe items into your cart (${skippedCount} item(s) skipped due to dietary/restaurant guardrails).`,
        );
      } else {
        toast.success("Group items added to your cart! Review and confirm to place.");
      }
      await navigate({ to: "/chat" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not merge group order.");
    } finally {
      setMerging(false);
    }
  };

  if (!session) {
    return (
      <div className="page-shell">
        <header className="page-head">
          <Link to="/chat" className="brand-link">
            <Logo />
          </Link>
        </header>
        <main className="group-empty-card">
          <Users size={28} />
          <h1>Group order not found</h1>
          <p>This shared group link may have expired or was created on another browser session.</p>
          <Link to="/chat" className="primary">
            Back to Raju
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="page-shell group-page">
      <header className="page-head">
        <Link to="/chat" className="back-link">
          <ArrowLeft size={16} />
          Back to table
        </Link>
        <Logo />
      </header>

      <main className="group-layout">
        <section className="group-hero-card">
          <div className="group-hero-top">
            <div>
              <span className="group-badge">
                <Users size={14} />
                Shared Group Order · {session.status === "merged" ? "Merged" : "Open"}
              </span>
              <h1>{session.hostName}’s Group Table</h1>
              <p>
                {session.restaurantName
                  ? `Ordering from ${session.restaurantName}`
                  : `Pick the first dish to lock the restaurant (${session.city})`}
              </p>
            </div>
            <div className="group-total-box">
              <span>Group Total</span>
              <strong>₹{totalAmount}</strong>
              <small>{session.items.reduce((n, i) => n + i.quantity, 0)} items</small>
            </div>
          </div>

          <div className="group-share-bar">
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="Shareable group order link"
              onClick={(e) => (e.target as HTMLInputElement).select()}
            />
            <button type="button" className="secondary" onClick={() => void handleCopyLink()}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        </section>

        <div className="group-columns">
          <section className="group-panel">
            <div className="group-panel-head">
              <h2>Add your dishes</h2>
              <button
                type="button"
                className="secondary small"
                onClick={handleSimulateFriend}
                disabled={session.status !== "open"}
              >
                <Sparkles size={14} />
                Simulate friend pick
              </button>
            </div>

            <label className="group-name-field">
              <span>Your name</span>
              <input
                type="text"
                value={participantName}
                onChange={(e) => setParticipantName(e.target.value)}
                placeholder="Enter your name (e.g. Ananya)"
                maxLength={40}
              />
            </label>

            <div className="group-dish-list">
              {availableDishes.map((dish) => {
                const restName =
                  restaurants.find((r) => r.id === dish.restaurantId)?.name ?? "Restaurant";
                return (
                  <div className="group-dish-row" key={dish.id}>
                    <img src={dish.image} alt={dish.name} loading="lazy" />
                    <div className="group-dish-info">
                      <strong>{dish.name}</strong>
                      <span>
                        {restName} · ₹{dish.price} · {dish.isVeg ? "Veg" : "Non-veg"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="primary small"
                      disabled={session.status !== "open"}
                      onClick={() => handleAddDish(dish)}
                    >
                      <Plus size={14} />
                      Add
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="group-panel">
            <h2>Who’s ordering ({groupedByPerson.length})</h2>
            {groupedByPerson.length === 0 ? (
              <p className="group-muted">
                No dishes added yet. Add a dish on the left or share the link with friends!
              </p>
            ) : (
              <div className="group-participants">
                {groupedByPerson.map(([person, data]) => (
                  <div className="group-person-card" key={person}>
                    <div className="group-person-head">
                      <strong>{person}</strong>
                      <span>₹{data.subtotal}</span>
                    </div>
                    <ul>
                      {data.items.map((item) => (
                        <li key={item.id}>
                          <span>
                            {item.quantity}× {item.dishName} (₹{item.price * item.quantity})
                          </span>
                          {session.status === "open" && (
                            <button
                              type="button"
                              aria-label={`Remove ${item.dishName}`}
                              onClick={() => handleRemoveItem(item.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            <div className="group-merge-footer">
              <p className="group-muted">
                Merging checks your dietary & allergen guardrails and opens your cart for explicit
                confirmation before placing.
              </p>
              <button
                type="button"
                className="primary full"
                disabled={!session.items.length || merging}
                onClick={() => void handleMergeAndPreview()}
              >
                {merging ? "Merging into your order..." : `Merge & Review Order (₹${totalAmount})`}
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
