import { sql } from "../db.js";
import { ApiError } from "../domain/errors.js";
import type { Profile } from "./auth.js";
import { rebuildCart, validateDishForProfile } from "./cart.js";

export async function listRegulars(userId: string) {
  const rows = await sql`
    select rg.dish_id, rg.quantity, rg.label, rg.created_at,
      d.restaurant_id, d.name, d.price, d.diet_class, d.allergens, d.spice_level,
      d.prep_minutes, d.rating,
      r.name as restaurant_name, r.is_open, r.open_hours
    from regulars rg
    join dishes d on d.id = rg.dish_id
    join restaurants r on r.id = d.restaurant_id
    where rg.user_id = ${userId}
    order by rg.created_at desc, d.name
  `;
  return rows.map((row: any) => ({
    dishId: String(row.dish_id),
    restaurantId: String(row.restaurant_id),
    name: String(row.name),
    restaurantName: String(row.restaurant_name),
    quantity: Number(row.quantity),
    label: String(row.label ?? ""),
    createdAt: String(row.created_at),
    price: Number(row.price),
    dietClass: String(row.diet_class),
    allergens: Array.from(row.allergens ?? []).map(String),
    spiceLevel: Number(row.spice_level),
    prepMinutes: Number(row.prep_minutes),
    rating: Number(row.rating),
    jainFriendly: String(row.diet_class).toLowerCase() === "jain",
    restaurantOpen: Boolean(row.is_open),
    restaurantOpenHours: String(row.open_hours ?? ""),
  }));
}

export async function saveRegular(
  userId: string,
  profile: Profile,
  dishId: string,
  quantity: number,
  label: string,
) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    throw new ApiError("VALIDATION", "Regular quantity must be between 1 and 20");
  }
  const cleanLabel = label.trim();
  if (cleanLabel.length > 80) throw new ApiError("VALIDATION", "Regular label must be 80 characters or fewer");
  const dish = await validateDishForProfile(dishId, profile);
  await sql`
    insert into regulars(user_id, dish_id, quantity, label)
    values(${userId}, ${dishId}, ${quantity}, ${cleanLabel})
    on conflict(user_id, dish_id) do update set quantity = excluded.quantity, label = excluded.label
  `;
  return { dishId, name: String(dish.name), quantity, label: cleanLabel };
}

export async function deleteRegular(userId: string, dishId: string) {
  const rows = await sql`
    delete from regulars where user_id = ${userId} and dish_id = ${dishId}
    returning dish_id
  `;
  return { removed: rows.length > 0 };
}

export async function orderRegulars(userId: string, profile: Profile, restaurantId?: string) {
  const regulars = await listRegulars(userId);
  if (!regulars.length) throw new ApiError("REGULARS_EMPTY", "You have no saved regulars yet");
  const restaurantIds = [...new Set(regulars.map((regular) => regular.restaurantId))];
  const options = [...new Map(regulars.map((regular) => [
    regular.restaurantId,
    { restaurantId: regular.restaurantId, restaurantName: regular.restaurantName },
  ] as const)).values()];
  if (!restaurantId && restaurantIds.length > 1) {
    throw new ApiError("CHOOSE_RESTAURANT", "Your regulars are from several restaurants", { options });
  }
  const selectedRestaurantId = restaurantId ?? restaurantIds[0];
  const selected = regulars.filter((regular) => regular.restaurantId === selectedRestaurantId);
  if (!selected.length) throw new ApiError("VALIDATION", "Choose a restaurant that has saved regulars");
  return rebuildCart(userId, profile, selected.map((regular) => ({
    dishId: regular.dishId,
    quantity: regular.quantity,
  })));
}
