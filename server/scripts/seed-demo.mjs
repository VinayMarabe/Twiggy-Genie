import { randomBytes, scryptSync } from "node:crypto";
import postgres from "postgres";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required; load server/.env first.");
const sql = postgres(process.env.DATABASE_URL, { ssl: "require", max: 2, connect_timeout: 10 });

const accounts = [
  {
    id: "twiggy-demo-bengaluru-veg",
    name: "Asha Demo",
    email: "asha.demo@example.com",
    password: "TwiggyVeg2026!",
    diet: "veg",
    city: "Bengaluru",
    address: "12 Demo Street, Indiranagar, Bengaluru",
    budget: 700,
    spice: "mild",
    cuisines: ["South Indian", "Desserts"],
  },
  {
    id: "twiggy-demo-mumbai-nonveg",
    name: "Kabir Demo",
    email: "kabir.demo@example.com",
    password: "TwiggyNonVeg2026!",
    diet: "nonveg",
    city: "Mumbai",
    address: "8 Demo Road, Andheri East, Mumbai",
    budget: 1000,
    spice: "hot",
    cuisines: ["Biryani", "North Indian"],
  },
];

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

try {
  for (const account of accounts) {
    const candidates = await sql`
      select d.id, d.name, d.price, d.prep_minutes, d.rating, d.diet_class, d.restaurant_id
      from dishes d
      join restaurants r on r.id = d.restaurant_id
      where lower(r.city) = lower(${account.city})
        and coalesce(cardinality(d.allergens), 0) = 0
        and (${account.diet === "veg"} = false or d.diet_class in ('veg', 'jain'))
      order by d.rating desc, d.id
      limit 4
    `;
    if (candidates.length < 4) {
      throw new Error(`Need four allergen-free ${account.diet} dishes in ${account.city}; found ${candidates.length}.`);
    }

    const profilePreferences = {
      spice: account.spice,
      cuisines: account.cuisines,
      allergensConfirmed: true,
    };
    await sql.begin(async (tx) => {
      const [existing] = await tx`select id from users where lower(email) = lower(${account.email}) or id = ${account.id} limit 1 for update`;
      if (existing && String(existing.id) !== account.id) {
        throw new Error(`Demo email ${account.email} already belongs to a different user id; resolve that row before seeding.`);
      }
      await tx`
        insert into users(id, email, password_hash, name, is_eval, created_at)
        values(${account.id}, ${account.email}, ${hashPassword(account.password)}, ${account.name}, false, now())
        on conflict(id) do update set
          email = excluded.email,
          password_hash = excluded.password_hash,
          name = excluded.name,
          is_eval = false
      `;
      await tx`
        insert into profiles(user_id, diet, allergens, city, address, budget, preferences, tour_completed)
        values(${account.id}, ${account.diet}, ${[]}, ${account.city}, ${account.address}, ${account.budget}, ${tx.json(profilePreferences)}, true)
        on conflict(user_id) do update set
          diet = excluded.diet,
          allergens = excluded.allergens,
          city = excluded.city,
          address = excluded.address,
          budget = excluded.budget,
          preferences = excluded.preferences,
          tour_completed = excluded.tour_completed
      `;

      for (let index = 0; index < 2; index += 1) {
        const dish = candidates[index];
        const quantity = index + 1;
        const total = Number(dish.price) * quantity;
        const orderId = `${account.id}-order-${index + 1}`;
        const previewId = `${account.id}-preview-${index + 1}`;
        const items = [{
          dishId: String(dish.id),
          name: String(dish.name),
          unitPrice: Number(dish.price),
          quantity,
          lineTotal: total,
        }];
        const placedAt = index === 0 ? "7 days" : "3 days";

        await tx`
          insert into order_previews(
            id, user_id, restaurant_id, cart_hash, items, subtotal, delivery_fee, tax, total,
            budget, eta_minutes, address, expires_at, used_at, created_at
          ) values(
            ${previewId}, ${account.id}, ${dish.restaurant_id}, 'seeded-demo-order', ${tx.json(items)},
            ${total}, 0, 0, ${total}, ${account.budget}, ${Number(dish.prep_minutes) + 20},
            ${account.address}, now() - interval '1 day', now() - interval '1 day', now() - interval '1 day'
          )
          on conflict(id) do update set items = excluded.items, total = excluded.total, budget = excluded.budget
        `;
        await tx`
          insert into orders(
            id, user_id, restaurant_id, preview_id, items, subtotal, delivery_fee, tax, total,
            eta_minutes, prep_minutes, address, placed_at, cancelled_at
          ) values(
            ${orderId}, ${account.id}, ${dish.restaurant_id}, ${previewId}, ${tx.json(items)},
            ${total}, 0, 0, ${total}, ${Number(dish.prep_minutes) + 20}, ${dish.prep_minutes},
            ${account.address}, now() - ${placedAt}::interval, null
          )
          on conflict(id) do update set
            restaurant_id = excluded.restaurant_id,
            preview_id = excluded.preview_id,
            items = excluded.items,
            subtotal = excluded.subtotal,
            total = excluded.total,
            placed_at = excluded.placed_at,
            cancelled_at = null
        `;
      }

      for (const dish of candidates.slice(2, 4)) {
        await tx`
          insert into regulars(user_id, dish_id, quantity, label)
          values(${account.id}, ${dish.id}, 1, 'Usual pick')
          on conflict(user_id, dish_id) do update set quantity = excluded.quantity, label = excluded.label
        `;
      }
    });
    console.log(`Seeded ${account.email}: 2 order history items and 2 regulars.`);
  }
  console.log("Demo seed complete. These credentials are for local evaluation only.");
} finally {
  await sql.end({ timeout: 5 });
}
