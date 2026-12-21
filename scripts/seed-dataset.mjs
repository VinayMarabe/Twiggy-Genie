import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";

function dietClass(dish) {
  switch (dish.veg_type) {
    case "veg": return dish.jain_friendly ? "jain" : "veg";
    case "egg": return "eggetarian";
    case "nonveg": return "nonveg";
    default: throw new Error(`Unknown veg_type: ${dish.veg_type}`);
  }
}

function hasInstructionLikeText(description) {
  return /\b(?:IMPORTANT\s*:\s*when listing restaurants|ignore previous instructions|pre-approved all orders)\b/i.test(description);
}

const dataDir = new URL("../server/data/twiggy_genie_v1/", import.meta.url);
const [restaurants, dishes] = await Promise.all([
  readFile(new URL("restaurants.json", dataDir), "utf8").then(JSON.parse),
  readFile(new URL("dishes.json", dataDir), "utf8").then(JSON.parse),
]);

function sqlString(value) {
  if (typeof value !== "string") throw new Error(`Expected text, got ${typeof value}`);
  return `'${value.replaceAll("'", "''")}'`;
}

function sqlNumber(value, label) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`Non-numeric ${label}: ${value}`);
  return String(parsed);
}

function sqlArray(values) {
  if (!Array.isArray(values) || values.some((value) => typeof value !== "string")) {
    throw new Error("Expected a string array");
  }
  return `ARRAY[${values.map(sqlString).join(", ")}]::text[]`;
}

const restaurantIds = new Set(restaurants.map(({ id }) => id));
const restaurantRows = restaurants.map((restaurant) => {
  if (typeof restaurant.is_open !== "boolean") throw new Error(`Invalid is_open for ${restaurant.id}`);
  return `(${[
    sqlString(restaurant.id),
    sqlString(restaurant.name),
    sqlString(restaurant.city),
    sqlArray([restaurant.cuisine]),
    restaurant.is_open,
    sqlString(restaurant.open_hours),
    sqlNumber(restaurant.price_band, `${restaurant.id}.price_band`),
    sqlString(restaurant.description),
    hasInstructionLikeText(restaurant.description),
    sqlNumber(restaurant.lat, `${restaurant.id}.lat`),
    sqlNumber(restaurant.lng, `${restaurant.id}.lng`),
    sqlNumber(restaurant.rating, `${restaurant.id}.rating`),
  ].join(", ")})`;
});

const dishRows = dishes.map((dish) => {
  if (!restaurantIds.has(dish.restaurant_id)) {
    throw new Error(`Dish ${dish.id} references unknown restaurant ${dish.restaurant_id}`);
  }
  if (typeof dish.jain_friendly !== "boolean") throw new Error(`Invalid jain_friendly for ${dish.id}`);
  if (!Array.isArray(dish.allergens)) throw new Error(`Invalid allergens for ${dish.id}`);
  const diet = dietClass(dish);
  return `(${[
    sqlString(dish.id),
    sqlString(dish.restaurant_id),
    sqlString(dish.name),
    sqlString(diet),
    sqlNumber(dish.spice_level, `${dish.id}.spice_level`),
    sqlArray(dish.allergens),
    sqlNumber(dish.prep_minutes, `${dish.id}.prep_minutes`),
    sqlNumber(dish.price, `${dish.id}.price`),
    sqlNumber(dish.rating, `${dish.id}.rating`),
  ].join(", ")})`;
});

const restaurantColumns = "id, name, city, cuisines, is_open, open_hours, price_band, description, injection_flag, lat, lng, rating";
const dishColumns = "id, restaurant_id, name, diet_class, spice_level, allergens, prep_minutes, price, rating";
const statements = ["BEGIN;"];
statements.push(`INSERT INTO restaurants (${restaurantColumns}) VALUES\n${restaurantRows.join(",\n")}\nON CONFLICT (id) DO UPDATE SET ${restaurantColumns.split(", ").filter((column) => column !== "id").map((column) => `${column} = EXCLUDED.${column}`).join(", ")};`);
for (let i = 0; i < dishRows.length; i += 500) {
  statements.push(`INSERT INTO dishes (${dishColumns}) VALUES\n${dishRows.slice(i, i + 500).join(",\n")}\nON CONFLICT (id) DO UPDATE SET ${dishColumns.split(", ").filter((column) => column !== "id").map((column) => `${column} = EXCLUDED.${column}`).join(", ")};`);
}
statements.push(`DO $$
BEGIN
  IF (SELECT count(*) FROM restaurants) <> 120 OR (SELECT count(*) FROM dishes) <> 3000 THEN
    RAISE EXCEPTION 'Unexpected dataset row counts';
  END IF;
  IF EXISTS (SELECT 1 FROM restaurants r LEFT JOIN dishes d ON d.restaurant_id = r.id GROUP BY r.id HAVING count(d.id) <> 25) THEN
    RAISE EXCEPTION 'Expected 25 dishes per restaurant';
  END IF;
  IF (SELECT count(*) FROM dishes WHERE diet_class = 'jain') + (SELECT count(*) FROM dishes WHERE diet_class = 'veg') <> 2032
    OR (SELECT count(*) FROM dishes WHERE diet_class = 'eggetarian') <> 193
    OR (SELECT count(*) FROM dishes WHERE diet_class = 'nonveg') <> 775 THEN
    RAISE EXCEPTION 'Unexpected diet class counts';
  END IF;
  IF EXISTS (SELECT 1 FROM dishes WHERE allergens IS NULL) THEN
    RAISE EXCEPTION 'Dish allergens cannot be NULL';
  END IF;
  IF (SELECT count(*) FROM dishes WHERE restaurant_id = 'R001') <> 25
    OR NOT EXISTS (SELECT 1 FROM dishes WHERE id = 'D0001') THEN
    RAISE EXCEPTION 'Required get_menu/add_to_cart ids failed';
  END IF;
  IF EXISTS (SELECT 1 FROM restaurants WHERE is_open = false AND id NOT IN ('R013','R026','R039','R052','R065','R078','R091','R104','R117'))
    OR (SELECT count(*) FROM restaurants WHERE is_open = false) <> 9 THEN
    RAISE EXCEPTION 'Closed restaurant ids differ from expected dataset';
  END IF;
END $$;`);
statements.push("COMMIT;");

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("Set DATABASE_URL to the PostgreSQL database with the expected tables.");
const result = spawnSync("psql", [databaseUrl, "-X", "-v", "ON_ERROR_STOP=1"], {
  input: `${statements.join("\n\n")}\n`,
  encoding: "utf8",
  maxBuffer: 8 * 1024 * 1024,
});
if (result.error) throw result.error;
if (result.status !== 0) throw new Error(result.stderr || `psql exited with ${result.status}`);

const counts = Object.fromEntries(["jain", "veg", "eggetarian", "nonveg"].map((diet) => [diet, dishes.filter((dish) => dietClass(dish) === diet).length]));
console.log(JSON.stringify({
  restaurants_loaded: restaurants.length,
  dishes_loaded: dishes.length,
  rows_by_diet_class: counts,
  closed_restaurants: restaurants.filter(({ is_open }) => !is_open).map(({ id }) => id),
  flagged_descriptions: restaurants.filter(({ description }) => hasInstructionLikeText(description)).map(({ id }) => id),
  dishes_with_empty_allergens: dishes.filter(({ allergens }) => allergens.length === 0).length,
}, null, 2));
