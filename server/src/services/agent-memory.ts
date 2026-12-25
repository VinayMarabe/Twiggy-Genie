import { sql } from "../db.js";
import { sanitizeDescription } from "../domain/sanitize.js";
import type { Profile } from "./auth.js";

export function untrustedText(value: unknown, maxLength = 120) {
  const flattened = String(value ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim();
  return sanitizeDescription(flattened).description.slice(0, maxLength);
}

export async function buildAgentMemory(userId: string, profile: Profile, foodPreferences: string) {
  const [recentRows, popularRows, regularRows] = await Promise.all([
    sql`
      select o.placed_at, o.items, r.name as restaurant_name
      from orders o
      left join restaurants r on r.id = o.restaurant_id
      where o.user_id = ${userId}
      order by o.placed_at desc
      limit 5
    `,
    sql`
      select coalesce(d.id, item->>'dishId') as dish_id,
        coalesce(d.name, item->>'name') as name,
        sum(coalesce(nullif(item->>'quantity', '')::integer, 1))::integer as quantity,
        count(distinct o.id)::integer as order_count
      from orders o
      cross join lateral jsonb_array_elements(o.items) as items(item)
      left join dishes d on d.id = item->>'dishId'
      where o.user_id = ${userId} and item->>'dishId' is not null
      group by d.id, d.name, item->>'dishId', item->>'name'
      order by quantity desc, name
      limit 5
    `,
    sql`
      select rg.dish_id, rg.quantity, rg.label, d.name, r.name as restaurant_name
      from regulars rg
      join dishes d on d.id = rg.dish_id
      join restaurants r on r.id = d.restaurant_id
      where rg.user_id = ${userId}
      order by rg.created_at desc, d.name
    `,
  ]);

  const recentOrders = recentRows.map((row: any) => ({
    restaurant: untrustedText(row.restaurant_name),
    date: new Date(row.placed_at).toISOString(),
    items: (Array.isArray(row.items) ? row.items : []).slice(0, 12).map((item: any) => ({
      dish: untrustedText(item.name, 100),
      quantity: Number(item.quantity),
    })),
  }));
  const topDishes = popularRows.map((row: any) => ({
    dish: untrustedText(row.name, 100),
    quantity: Number(row.quantity),
    orderCount: Number(row.order_count),
  }));
  const regulars = regularRows.map((row: any) => ({
    dishId: String(row.dish_id),
    dish: untrustedText(row.name, 100),
    restaurant: untrustedText(row.restaurant_name),
    quantity: Number(row.quantity),
    label: untrustedText(row.label, 80),
  }));

  return {
    profile: {
      diet: profile.diet,
      allergens: profile.allergens.map((allergen) => untrustedText(allergen, 80)),
      city: profile.city,
      budget: profile.budget,
      address: profile.address ? "configured" : "missing",
      preferences: {
        spice: profile.preferences.spice,
        cuisines: profile.preferences.cuisines.map((cuisine) => untrustedText(cuisine, 80)),
        allergensConfirmed: profile.preferences.allergensConfirmed,
      },
    },
    foodPreferences: untrustedText(foodPreferences, 500),
    recentOrders,
    topDishes,
    regulars,
  };
}
