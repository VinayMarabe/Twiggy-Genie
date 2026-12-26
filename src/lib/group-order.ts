import { api, type Dish } from "./api";

export interface GroupParticipantItem {
  id: string;
  participantName: string;
  dishId: string;
  dishName: string;
  price: number;
  isVeg: boolean;
  quantity: number;
  restaurantId: string;
  restaurantName: string;
}

export interface GroupOrderSession {
  id: string;
  hostName: string;
  restaurantId: string | null;
  restaurantName: string | null;
  city: string;
  createdAt: string;
  status: "open" | "merged";
  items: GroupParticipantItem[];
}

const STORAGE_KEY = "twiggy:group-orders";

function apiBase(): string | null {
  const raw = import.meta.env.VITE_API_BASE_URL?.trim();
  return raw ? raw.replace(/\/$/, "") : null;
}

function readAll(): Record<string, GroupOrderSession> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, GroupOrderSession>) : {};
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, GroupOrderSession>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors in restricted/incognito contexts.
  }
}

function encodeSeed(session: GroupOrderSession): string {
  try {
    const json = JSON.stringify(session);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  } catch {
    return "";
  }
}

function decodeSeed(seed: string): GroupOrderSession | null {
  try {
    const padded = seed.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((seed.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as GroupOrderSession;
    return parsed && typeof parsed.id === "string" && Array.isArray(parsed.items) ? parsed : null;
  } catch {
    return null;
  }
}

export function createGroupOrder(params: {
  hostName: string;
  city: string;
  restaurantId?: string | null;
  restaurantName?: string | null;
  initialItems?: Array<{ dish: Dish; quantity: number; restaurantName?: string }>;
}): GroupOrderSession {
  const id = `grp-${crypto.randomUUID().slice(0, 8)}`;
  const session: GroupOrderSession = {
    id,
    hostName: params.hostName.trim() || "Host",
    restaurantId: params.restaurantId ?? null,
    restaurantName: params.restaurantName ?? null,
    city: params.city || "Bengaluru",
    createdAt: new Date().toISOString(),
    status: "open",
    items: (params.initialItems ?? []).map((entry) => ({
      id: crypto.randomUUID(),
      participantName: params.hostName.trim() || "Host",
      dishId: entry.dish.id,
      dishName: entry.dish.name,
      price: entry.dish.price,
      isVeg: entry.dish.isVeg,
      quantity: entry.quantity,
      restaurantId: entry.dish.restaurantId,
      restaurantName: entry.restaurantName ?? params.restaurantName ?? "Restaurant",
    })),
  };

  const all = readAll();
  all[id] = session;
  writeAll(all);
  return session;
}

export async function createGroupOrderAsync(params: {
  hostName: string;
  city: string;
  restaurantId?: string | null;
  restaurantName?: string | null;
  initialItems?: Array<{ dish: Dish; quantity: number; restaurantName?: string }>;
}): Promise<GroupOrderSession> {
  const base = apiBase();
  const token = api.accessToken();
  if (base && token) {
    const res = await fetch(`${base}/api/groups`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        hostName: params.hostName,
        city: params.city,
        restaurantId: params.restaurantId ?? null,
        initialItems: (params.initialItems ?? []).map((i) => ({
          dishId: i.dish.id,
          quantity: i.quantity,
        })),
      }),
    });
    if (res.ok) {
      return (await res.json()) as GroupOrderSession;
    }
  }
  return createGroupOrder(params);
}

export function getGroupOrder(id: string, seed?: string | null): GroupOrderSession | null {
  const all = readAll();
  if (all[id]) return all[id];
  if (seed) {
    const decoded = decodeSeed(seed);
    if (decoded && decoded.id === id) {
      all[id] = decoded;
      writeAll(all);
      return decoded;
    }
  }
  return null;
}

export async function fetchGroupOrder(id: string, seed?: string | null): Promise<GroupOrderSession | null> {
  const base = apiBase();
  if (base) {
    try {
      const res = await fetch(`${base}/api/groups/${encodeURIComponent(id)}`);
      if (res.ok) {
        return (await res.json()) as GroupOrderSession;
      }
    } catch {
      // Fallback to local/seed if backend is unreachable.
    }
  }
  return getGroupOrder(id, seed);
}

export function addGroupItem(
  id: string,
  params: { participantName: string; dish: Dish; restaurantName: string; quantity?: number },
): GroupOrderSession | null {
  const all = readAll();
  const session = all[id];
  if (!session || session.status !== "open") return session ?? null;

  const participant = params.participantName.trim() || "Friend";
  const qty = Math.max(1, params.quantity ?? 1);
  const existing = session.items.find(
    (item) =>
      item.participantName.toLowerCase() === participant.toLowerCase() &&
      item.dishId === params.dish.id,
  );

  const updatedItems = existing
    ? session.items.map((item) =>
        item.id === existing.id ? { ...item, quantity: item.quantity + qty } : item,
      )
    : [
        ...session.items,
        {
          id: crypto.randomUUID(),
          participantName: participant,
          dishId: params.dish.id,
          dishName: params.dish.name,
          price: params.dish.price,
          isVeg: params.dish.isVeg,
          quantity: qty,
          restaurantId: params.dish.restaurantId,
          restaurantName: params.restaurantName,
        },
      ];

  const updated: GroupOrderSession = {
    ...session,
    restaurantId: session.restaurantId ?? params.dish.restaurantId,
    restaurantName: session.restaurantName ?? params.restaurantName,
    items: updatedItems,
  };
  all[id] = updated;
  writeAll(all);
  return updated;
}

export async function addGroupItemAsync(
  id: string,
  params: { participantName: string; dish: Dish; restaurantName: string; quantity?: number },
): Promise<GroupOrderSession | null> {
  const base = apiBase();
  if (base) {
    const res = await fetch(`${base}/api/groups/${encodeURIComponent(id)}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        participantName: params.participantName,
        dishId: params.dish.id,
        quantity: params.quantity ?? 1,
      }),
    });
    if (res.ok) {
      return (await res.json()) as GroupOrderSession;
    }
    const err = await res.json().catch(() => null);
    throw new Error(err?.error?.message || "Could not add item to group order");
  }
  return addGroupItem(id, params);
}

export function removeGroupItem(id: string, itemId: string): GroupOrderSession | null {
  const all = readAll();
  const session = all[id];
  if (!session) return null;
  const updatedItems = session.items.filter((item) => item.id !== itemId);
  const updated: GroupOrderSession = {
    ...session,
    restaurantId: updatedItems.length ? session.restaurantId : null,
    restaurantName: updatedItems.length ? session.restaurantName : null,
    items: updatedItems,
  };
  all[id] = updated;
  writeAll(all);
  return updated;
}

export async function removeGroupItemAsync(id: string, itemId: string): Promise<GroupOrderSession | null> {
  const base = apiBase();
  if (base) {
    const res = await fetch(
      `${base}/api/groups/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      return (await res.json()) as GroupOrderSession;
    }
  }
  return removeGroupItem(id, itemId);
}

export function markGroupMerged(id: string): GroupOrderSession | null {
  const all = readAll();
  const session = all[id];
  if (!session) return null;
  const updated: GroupOrderSession = { ...session, status: "merged" };
  all[id] = updated;
  writeAll(all);
  return updated;
}

export async function markGroupMergedAsync(id: string): Promise<GroupOrderSession | null> {
  const base = apiBase();
  const token = api.accessToken();
  if (base && token) {
    const res = await fetch(`${base}/api/groups/${encodeURIComponent(id)}/merge`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      return (await res.json()) as GroupOrderSession;
    }
  }
  return markGroupMerged(id);
}

export function buildGroupShareUrl(session: GroupOrderSession): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  if (apiBase()) {
    return `${origin}/group/${session.id}`;
  }
  const seed = encodeSeed(session);
  return seed ? `${origin}/group/${session.id}?seed=${seed}` : `${origin}/group/${session.id}`;
}
