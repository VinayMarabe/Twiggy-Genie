import { expect, test, type Page } from "@playwright/test";

async function registerAndSitDown(page: Page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector('a[href="/register"]');
  await page.click('a[href="/register"]');

  await page.fill("#name", "Meera Nair");
  await page.fill("#email", `meera-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`);
  await page.fill("#password", "password123");
  await page.fill("#confirm-password", "password123");
  await page.click("form button.primary");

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

test.describe("Twiggy Genie Adaptive Tour & UI", () => {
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
    // Real cart remains untouched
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
});
