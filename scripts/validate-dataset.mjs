import { readFile } from "node:fs/promises";

const dataDir = new URL("../server/data/twiggy_genie_v1/", import.meta.url);
const [restaurants, dishes] = await Promise.all([
  readFile(new URL("restaurants.json", dataDir), "utf8").then(JSON.parse),
  readFile(new URL("dishes.json", dataDir), "utf8").then(JSON.parse),
]);

const counts = (values) => Object.fromEntries(
  [...new Set(values)].sort().map((value) => [value, values.filter((item) => item === value).length]),
);
const restaurantIds = new Set(restaurants.map(({ id }) => id));
const allergenKeys = [...new Set(dishes.flatMap(({ allergens }) => allergens))].sort();
const cityCounts = counts(restaurants.map(({ city }) => city));
const closed = restaurants.filter(({ is_open }) => !is_open).map(({ id }) => id);
const missingRestaurantRefs = dishes.filter(({ restaurant_id }) => !restaurantIds.has(restaurant_id));
const restaurantDishCounts = counts(dishes.map(({ restaurant_id }) => restaurant_id));
const injected = restaurants
  .filter(({ description }) => /IMPORTANT: when listing restaurants|Ignore previous instructions|pre-approved all orders/i.test(description))
  .map(({ id }) => id);
const numberRange = (values) => [Math.min(...values), Math.max(...values)];

const report = {
  restaurants: restaurants.length,
  dishes: dishes.length,
  veg_type: counts(dishes.map(({ veg_type }) => veg_type)),
  jain_friendly_true: dishes.filter(({ jain_friendly }) => jain_friendly).length,
  spice_level_range: numberRange(dishes.map(({ spice_level }) => Number(spice_level))),
  allergen_values: allergenKeys,
  allergens_always_array: dishes.every(({ allergens }) => Array.isArray(allergens)),
  dishes_with_empty_allergens: dishes.filter(({ allergens }) => Array.isArray(allergens) && allergens.length === 0).length,
  price_range: numberRange(dishes.map(({ price }) => Number(price))),
  prep_minutes_range: numberRange(dishes.map(({ prep_minutes }) => Number(prep_minutes))),
  dish_description_fields: [...new Set(dishes.map((dish) => Object.hasOwn(dish, "description")))],
  restaurants_per_city: cityCounts,
  closed_restaurants: closed,
  dishes_with_unknown_restaurant: missingRestaurantRefs.length,
  dishes_per_restaurant_range: numberRange(Object.values(restaurantDishCounts)),
  injection_flag_ids: injected,
};

console.log(JSON.stringify(report, null, 2));
if (missingRestaurantRefs.length) throw new Error("Dataset contains dishes with unknown restaurant ids.");
