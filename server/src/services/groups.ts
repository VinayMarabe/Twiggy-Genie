import { randomUUID } from "node:crypto";
import { sql } from "../db.js";
import { ApiError } from "../domain/errors.js";

export interface GroupOrderItemView {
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

export interface GroupOrderView {
  id: string;
  hostName: string;
  restaurantId: string | null;
  restaurantName: string | null;
  city: string;
  createdAt: string;
  status: "open" | "merged";
  items: GroupOrderItemView[];
}

export async function getGroupOrder(id: string): Promise<GroupOrderView | null> {
  const rows = await sql`
    SELECT g.id, g.host_name, g.restaurant_id, r.name AS restaurant_name, g.city, g.status, g.created_at
    FROM public.group_orders g
    LEFT JOIN public.restaurants r ON r.id = g.restaurant_id
    WHERE g.id = ${id}
    LIMIT 1
  `;
  const group = rows[0];
  if (!group) return null;

  const itemRows = await sql`
    SELECT i.id, i.participant_name, i.dish_id, d.name AS dish_name, d.price, d.diet_class,
           i.quantity, d.restaurant_id, r.name AS restaurant_name
    FROM public.group_order_items i
    JOIN public.dishes d ON d.id = i.dish_id
    JOIN public.restaurants r ON r.id = d.restaurant_id
    WHERE i.group_id = ${id}
    ORDER BY i.created_at ASC
  `;

  return {
    id: String(group.id),
    hostName: String(group.host_name),
    restaurantId: group.restaurant_id ? String(group.restaurant_id) : null,
    restaurantName: group.restaurant_name ? String(group.restaurant_name) : null,
    city: String(group.city),
    status: group.status === "merged" ? "merged" : "open",
    createdAt: new Date(group.created_at).toISOString(),
    items: itemRows.map((row: any) => ({
      id: String(row.id),
      participantName: String(row.participant_name),
      dishId: String(row.dish_id),
      dishName: String(row.dish_name),
      price: Number(row.price),
      isVeg: row.diet_class !== "nonveg",
      quantity: Number(row.quantity),
      restaurantId: String(row.restaurant_id),
      restaurantName: String(row.restaurant_name),
    })),
  };
}

export async function createGroupOrder(params: {
  hostUserId: string;
  hostName: string;
  city: string;
  restaurantId?: string | null;
  initialItems?: Array<{ dishId: string; quantity: number }>;
}): Promise<GroupOrderView> {
  const id = `grp-${randomUUID().slice(0, 8)}`;
  const hostName = params.hostName.trim() || "Host";
  const city = params.city.trim() || "Bengaluru";

  await sql`
    INSERT INTO public.group_orders (id, host_user_id, host_name, restaurant_id, city, status)
    VALUES (${id}, ${params.hostUserId}, ${hostName}, ${params.restaurantId ?? null}, ${city}, 'open')
  `;

  if (params.initialItems?.length) {
    for (const item of params.initialItems) {
      await sql`
        INSERT INTO public.group_order_items (id, group_id, participant_name, dish_id, quantity)
        VALUES (${randomUUID()}, ${id}, ${hostName}, ${item.dishId}, ${Math.max(1, Math.min(20, item.quantity))})
      `;
    }
  }

  const created = await getGroupOrder(id);
  if (!created) throw new ApiError("NOT_FOUND", "Could not create group order");
  return created;
}

export async function addGroupOrderItem(params: {
  groupId: string;
  participantName: string;
  dishId: string;
  quantity: number;
}): Promise<GroupOrderView> {
  const groupRows = await sql`
    SELECT id, restaurant_id, status FROM public.group_orders WHERE id = ${params.groupId} LIMIT 1
  `;
  const group = groupRows[0];
  if (!group) throw new ApiError("NOT_FOUND", "Group order not found");
  if (group.status !== "open") throw new ApiError("VALIDATION", "This group order is already closed");

  const dishRows = await sql`
    SELECT id, restaurant_id FROM public.dishes WHERE id = ${params.dishId} LIMIT 1
  `;
  const dish = dishRows[0];
  if (!dish) throw new ApiError("NOT_FOUND", "Dish not found");

  if (group.restaurant_id && group.restaurant_id !== dish.restaurant_id) {
    throw new ApiError("VALIDATION", "All items in a group order must be from the same restaurant");
  }

  if (!group.restaurant_id) {
    await sql`
      UPDATE public.group_orders SET restaurant_id = ${dish.restaurant_id} WHERE id = ${params.groupId}
    `;
  }

  const participant = params.participantName.trim() || "Friend";
  const qty = Math.max(1, Math.min(20, params.quantity));
  const existing = await sql`
    SELECT id, quantity FROM public.group_order_items
    WHERE group_id = ${params.groupId} AND lower(participant_name) = lower(${participant}) AND dish_id = ${params.dishId}
    LIMIT 1
  `;

  if (existing[0]) {
    const nextQty = Math.min(20, Number(existing[0].quantity) + qty);
    await sql`
      UPDATE public.group_order_items SET quantity = ${nextQty} WHERE id = ${existing[0].id}
    `;
  } else {
    await sql`
      INSERT INTO public.group_order_items (id, group_id, participant_name, dish_id, quantity)
      VALUES (${randomUUID()}, ${params.groupId}, ${participant}, ${params.dishId}, ${qty})
    `;
  }

  const updated = await getGroupOrder(params.groupId);
  if (!updated) throw new ApiError("NOT_FOUND", "Group order not found");
  return updated;
}

export async function removeGroupOrderItem(groupId: string, itemId: string): Promise<GroupOrderView> {
  const groupRows = await sql`
    SELECT id, status FROM public.group_orders WHERE id = ${groupId} LIMIT 1
  `;
  if (!groupRows[0]) throw new ApiError("NOT_FOUND", "Group order not found");
  if (groupRows[0].status !== "open") throw new ApiError("VALIDATION", "This group order is already closed");

  await sql`
    DELETE FROM public.group_order_items WHERE id = ${itemId} AND group_id = ${groupId}
  `;

  const remaining = await sql`
    SELECT count(*)::int AS cnt FROM public.group_order_items WHERE group_id = ${groupId}
  `;
  if (Number(remaining[0]?.cnt ?? 0) === 0) {
    await sql`
      UPDATE public.group_orders SET restaurant_id = NULL WHERE id = ${groupId}
    `;
  }

  const updated = await getGroupOrder(groupId);
  if (!updated) throw new ApiError("NOT_FOUND", "Group order not found");
  return updated;
}

export async function markGroupOrderMerged(groupId: string, hostUserId: string): Promise<GroupOrderView> {
  const rows = await sql`
    SELECT id, host_user_id FROM public.group_orders WHERE id = ${groupId} LIMIT 1
  `;
  const group = rows[0];
  if (!group) throw new ApiError("NOT_FOUND", "Group order not found");
  if (String(group.host_user_id) !== hostUserId) {
    throw new ApiError("UNAUTHORIZED", "Only the host can merge this group order");
  }

  await sql`
    UPDATE public.group_orders SET status = 'merged' WHERE id = ${groupId}
  `;
  const updated = await getGroupOrder(groupId);
  if (!updated) throw new ApiError("NOT_FOUND", "Group order not found");
  return updated;
}
