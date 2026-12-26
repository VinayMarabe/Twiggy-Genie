import { expect, test, type Page } from "@playwright/test";

async function registerAndSitDown(page: Page) {
  await page.goto("/", { waitUntil: "load" });
  await page.waitForSelector(".landing-hero");
  await expect(page.locator(".landing-hero h1")).toContainText("Your cravings. Your AI food genie.");
  await Promise.all([
    page.waitForURL("**/register"),
    page.click('.landing-hero a[href="/register"]'),
  ]);
  await expect(async () => {
    await page.fill("#password", "");
    await page.fill("#password", "Password123!");
    await expect(page.locator(".password-strength")).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 10000 });
  await page.fill("#name", "Meera Nair");
  await page.fill("#email", `meera-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`);
  await page.fill("#confirm-password", "Password123!");
  await page.check('.auth-terms-row input[type="checkbox"]');
  await page.click('form button[type="submit"]');

  await page.waitForURL("**/onboarding");
  await page.click('button:has-text("Continue")');

  const noAllergies = page.locator('button:has-text("No allergies"), label:has-text("No allergies")').first();
  if (await noAllergies.count()) await noAllergies.click();
  await page.click('button:has-text("Continue")');

  const addr = page.locator('input[placeholder*="address" i], textarea').first();
  if (await addr.count()) await addr.fill("42 Indiranagar 100ft Rd");
  await page.click('button:has-text("Continue")');

  await page.click('button:has-text("Meet your Genie")');
  await page.waitForURL("**/chat");
  await page.click("button.sit-down");
  await page.waitForSelector(".adaptive-tour-card");
}

test.describe("Twiggy Genie Landing, Auth, Adaptive Tour & UI", () => {
  test("verifies landing page, split-screen auth, password toggle, and login flow", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/", { waitUntil: "load" });
    await expect(page.locator(".landing-hero h1")).toContainText("Your cravings. Your AI food genie.");
    await expect(page.locator("#how-it-works")).toBeVisible();
    await expect(page.locator("#features")).toBeVisible();
    await expect(page.locator("#meet-raju .raju-puppet")).toBeVisible();

    // Interactive Raju state preview on landing page (retry click until SSR hydration attaches listeners)
    await expect(async () => {
      await page.click('#meet-raju button:has-text("Thinking")');
      await expect(page.locator("#meet-raju .raju-puppet")).toHaveAttribute("data-raju-state", "thinking", { timeout: 500 });
    }).toPass({ timeout: 8000 });

    // Navigate to Login page & verify standardized labels, tab switch, password visibility, and sign in
    await page.click('.landing-nav a[href="/login"]');
    await page.waitForURL("**/login");
    await expect(page.locator(".auth-card-split h2")).toContainText("Welcome Back");
    await expect(page.locator(".auth-switch-line")).toContainText("New to Twiggy Genie?");
    await expect(page.locator(".auth-switch-line a")).toContainText("Sign Up");

    // Switch to Sign Up tab and verify checkbox alignment + labels
    await page.click('.auth-mode-tabs a[href="/register"]');
    await page.waitForURL("**/register");
    await expect(page.locator(".auth-card-split h2")).toContainText("Create Your Account");
    await expect(page.locator(".auth-switch-line")).toContainText("Already have an account?");
    await expect(page.locator(".auth-switch-line a")).toContainText("Sign In");
    const cbBox = await page.locator('.auth-terms-row input[type="checkbox"]').boundingBox();
    expect(cbBox).not.toBeNull();
    expect(Math.round(cbBox!.width)).toBe(18);
    expect(Math.round(cbBox!.height)).toBe(18);

    // Switch back to Sign In tab
    await page.click('.auth-mode-tabs a[href="/login"]');
    await page.waitForURL("**/login");

    const passInput = page.locator("#password");
    await passInput.fill("secretpass");
    await expect(passInput).toHaveAttribute("type", "password");
    await page.click('button[aria-label="Show password"]');
    await expect(passInput).toHaveAttribute("type", "text");

    await page.fill("#email", "aarav@example.com");
    await page.click('form button[type="submit"]');
    await page.waitForURL("**/chat");
    await expect(page.locator("button.sit-down")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("walks through all 11 tour steps with isolated simulated previews and no errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await registerAndSitDown(page);

    // Step 1: Meet Raju
    await expect(page.locator("#adaptive-tour-title")).toContainText("Meet Raju");
    await expect(page.locator(".adaptive-tour-meta")).toContainText("Step 1 of 11");
    await expect(page.locator(".waiter-stage .raju-puppet")).toHaveAttribute("data-raju-state", /.+/);
    await expect(page.locator(".adaptive-tour-card .raju-puppet")).toBeVisible();

    // Step 2: Voice and text ordering
    await page.click('.adaptive-tour-card button:has-text("Next")');
    await expect(page.locator("#adaptive-tour-title")).toContainText("Voice and text ordering");

    // Step 3: Food preferences
    await page.click('.adaptive-tour-card button:has-text("Next")');
    await expect(page.locator("#adaptive-tour-title")).toContainText("Food preferences");
    await expect(page.locator('[data-tour="tour-profile-preview"]')).toBeVisible();

    // Step 4: Dish recommendation cards
    await page.click('.adaptive-tour-card button:has-text("Next")');
    await expect(page.locator("#adaptive-tour-title")).toContainText("Dish recommendation cards");
    await expect(page.locator('[data-tour="tour-dishes-preview"]')).toBeVisible();

    // Step 5: Your cart (interactive isolated +/-)
    await page.click('.adaptive-tour-card button:has-text("Next")');
    await expect(page.locator("#adaptive-tour-title")).toContainText("Your cart");
    await expect(page.locator('[data-tour="tour-cart-preview"]')).toContainText("₹508");
    await page.click('button[aria-label="Increase sample Paneer Tikka"]');
    await expect(page.locator('[data-tour="tour-cart-preview"]')).toContainText("₹797");
    await expect(page.locator(".notepad-label").first()).toContainText("0 items · ₹0");

    // Step 6: Save regulars (isolated heart toggle)
    await page.click('.adaptive-tour-card button:has-text("Next")');
    await expect(page.locator("#adaptive-tour-title")).toContainText("Save your regular dishes");
    const sampleHeart = page.locator('[data-tour="tour-heart-preview"] [data-tour="regulars-heart"]');
    await sampleHeart.click();
    await expect(sampleHeart).toHaveClass(/saved/);

    // Step 7: Preview before confirming
    await page.click('.adaptive-tour-card button:has-text("Next")');
    await expect(page.locator("#adaptive-tour-title")).toContainText("Preview before confirming");
    await expect(page.locator('[data-tour="tour-checkout-preview"] button:disabled')).toBeVisible();

    // Step 8: Track an order
    await page.click('.adaptive-tour-card button:has-text("Next")');
    await expect(page.locator("#adaptive-tour-title")).toContainText("Track an order");
    await expect(page.locator('[data-tour="tour-tracking-preview"]')).toBeVisible();

    // Step 9: Orders and reorder
    await page.click('.adaptive-tour-card button:has-text("Next")');
    await expect(page.locator("#adaptive-tour-title")).toContainText("Orders and reorder");
    await expect(page.locator('[data-tour="tour-orders-preview"]')).toBeVisible();

    // Step 10: Kitchen notes
    await page.click('.adaptive-tour-card button:has-text("Next")');
    await expect(page.locator("#adaptive-tour-title")).toContainText("Kitchen notes");
    await expect(page.locator('[data-tour="tour-kitchen-preview"]')).toBeVisible();

    // Test Save & exit + Resume
    await page.click('.adaptive-tour-card button:has-text("Save & exit")');
    await expect(page.locator(".adaptive-tour-card")).toHaveCount(0);
    await page.click('button[aria-label="Account and settings"]');
    await page.click('text=Take a tour');
    await expect(page.locator(".adaptive-tour-meta")).toContainText("Step 10 of 11");

    // Step 11: Finish and explore
    await page.click('.adaptive-tour-card button:has-text("Next")');
    await expect(page.locator("#adaptive-tour-title")).toContainText("Finish and explore");
    await expect(page.locator(".tour-checklist")).toBeVisible();

    // Restart check
    await page.click('.adaptive-tour-card button:has-text("Restart")');
    await expect(page.locator(".adaptive-tour-meta")).toContainText("Step 1 of 11");

    // Finish tour
    await page.click('.adaptive-tour-card button:has-text("Skip tour")');
    await expect(page.locator(".adaptive-tour-card")).toHaveCount(0);

    // Switch to Type mode and send a real message to see dish cards + contextual hint
    await page.click('button:has-text("Type")');
    const input = page.locator('input[placeholder*="Tell Raju"]');
    await input.fill("Biryani for two");
    const sendBtn = page.locator('button[aria-label="Send message"]');
    await expect(sendBtn).toBeEnabled({ timeout: 5000 });
    await sendBtn.click();
    await expect(page.locator('.menu-board [data-tour="regulars-heart"]').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('[data-hint="favourites"]')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("verifies Raju proportions on login/register across desktop viewports and notification dismissal persistence", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    // 1. Check Raju visibility & identical dimensions on /login and /register at 1366x768 & 1920x1080
    for (const vp of [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }, { width: 1024, height: 768 }]) {
      await page.setViewportSize(vp);
      await page.goto("/login", { waitUntil: "load" });
      const loginBox = await page.locator(".auth-aside-raju .raju-puppet").boundingBox();
      expect(loginBox).not.toBeNull();
      expect(loginBox!.y + loginBox!.height).toBeLessThanOrEqual(vp.height + 2);

      await page.goto("/register", { waitUntil: "load" });
      const regBox = await page.locator(".auth-aside-raju .raju-puppet").boundingBox();
      expect(regBox).not.toBeNull();
      expect(Math.abs(loginBox!.width - regBox!.width)).toBeLessThanOrEqual(2);
      expect(Math.abs(loginBox!.height - regBox!.height)).toBeLessThanOrEqual(2);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow).toBe(false);
    }

    // 2. Check tablet (768x1024) & mobile (390x844) have zero horizontal overflow
    for (const vp of [{ width: 768, height: 1024 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(vp);
      await page.goto("/login", { waitUntil: "load" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow).toBe(false);
    }

    // 3. Delivered-order notification dismissal & persistence after page refresh
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login", { waitUntil: "load" });
    await page.evaluate(() => {
      const order = {
        id: "ORD-TEST-DELIVERED",
        status: "DELIVERED",
        createdAt: Date.now() - 60000,
        timestamps: { DELIVERED: Date.now() - 5000 },
        preview: {
          confirmationId: "conf-1",
          restaurantId: "r0",
          items: [{ dish: { id: "d0", restaurantId: "r0", name: "Paneer Tikka", price: 249, isVeg: true, spiceLevel: 3, allergens: ["dairy"], prepMinutes: 18, rating: 4.5, jainFriendly: false, description: "", image: "" }, quantity: 1 }],
          subtotal: 249,
          deliveryFee: 35,
          taxes: 12,
          total: 296,
          etaMinutes: 25,
          warnings: [],
          expiresAt: Date.now() + 600000,
        },
      };
      localStorage.setItem("twiggy.orders:demo-aarav@example.com", JSON.stringify([order]));
    });
    await expect(async () => {
      await page.click('button[aria-label="Show password"]');
      await expect(page.locator("#password")).toHaveAttribute("type", "text", { timeout: 500 });
    }).toPass({ timeout: 10000 });
    await page.fill("#email", "aarav@example.com");
    await page.fill("#password", "password123");
    await page.click('form button[type="submit"]');
    await page.waitForURL("**/chat");
    await page.click("button.sit-down");
    await page.click('.adaptive-tour-card button:has-text("Skip tour")');

    await expect(page.locator('[data-tour="order-tracker"]')).toBeVisible();
    await expect(page.locator(".kitchen-badge")).toContainText("1");
    await page.click('[data-tour="order-tracker"]');
    await page.click("button.kitchen-ack-btn");
    await expect(page.locator('[data-tour="order-tracker"]')).toHaveCount(0);

    // Reload and confirm notification stays dismissed
    await page.reload({ waitUntil: "load" });
    await expect(page.locator('[data-tour="order-tracker"]')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("shows time/weather suggestions and supports shared-link group ordering", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/login", { waitUntil: "load" });
    await expect(async () => {
      await page.click('button[aria-label="Show password"]');
      await expect(page.locator("#password")).toHaveAttribute("type", "text", { timeout: 500 });
    }).toPass({ timeout: 10000 });
    await page.fill("#email", "aarav@example.com");
    await page.fill("#password", "password123");
    await page.click('form button[type="submit"]');
    await page.waitForURL("**/chat");
    await page.click("button.sit-down");
    await page.click('.adaptive-tour-card button:has-text("Skip tour")');

    // Time-of-day & weather suggestion pill should render above quick replies
    await expect(page.locator(".context-pill")).toBeVisible();
    await expect(page.locator(".quick-replies .chip")).toHaveCount(3);

    // Start a group order from the Scene header
    await page.click('button[aria-label="Start group order"]');
    await page.waitForURL("**/group/grp-*");
    await expect(page.locator(".group-hero-top h1")).toContainText("Group Table");

    // Add a dish as a friend and simulate another friend's pick
    await page.fill('.group-name-field input', "Ananya");
    await page.locator(".group-dish-row button").first().click();
    await page.click('button:has-text("Simulate friend pick")');
    await expect(page.locator(".group-person-card")).toHaveCount(2);

    // Merge into host's cart and return to /chat
    await page.click('button:has-text("Merge & Review Order")');
    await page.waitForURL("**/chat");
    await expect(page.locator(".notepad-from:visible").first()).toBeVisible();

    expect(errors).toEqual([]);
  });
});
