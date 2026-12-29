import { expect, test, type Page } from "@playwright/test";

/**
 * One full browser test of the main flows. Needs: Postgres with the demo built
 * (make demo), the AI service on AI_SERVICE_URL and the fake WooCommerce store
 * (scripts/fake_woo.py) on FAKE_STORE_URL, with ALLOW_INSECURE_STORES=1.
 */
const STORE = process.env.FAKE_STORE_URL ?? "http://localhost:8099";
const KEY = "ck_test_key_123";
const SECRET = "cs_test_secret_123";

async function signUp(page: Page, email: string) {
  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/app");
}

test("public demo: guided path from top problem to evidence, read-only, phone width", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Try the demo/ }).click();
  await expect(page.getByText("Sample data.")).toBeVisible();
  await page.getByRole("link", { name: "Start with the top problem" }).click();
  await expect(page.getByText("Step 1 · Top problem")).toBeVisible();
  await expect(page.getByText("Step 2 · Evidence")).toBeVisible();
  await expect(page.getByText("Step 3 · Suggested action")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Supporting reviews \(\d+\)/ })).toBeVisible();
  // Read-only: no decision buttons.
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reject" })).toHaveCount(0);

  // Every number links to the reviews behind it.
  await page.getByRole("link", { name: /reviews from \d+ different customers/ }).click();
  await expect(page.getByText("Showing reviews for: one topic")).toBeVisible();

  // 375-pixel phone: no sideways scrolling.
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/demo");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("demo API cannot change data", async ({ request }) => {
  const res = await request.patch("/api/insights/00000000-0000-0000-0000-000000000000", { data: { decision: "approve" } });
  expect(res.status()).toBe(401);
});

test("signed-out visitor who opens a private page goes to sign-in", async ({ page }) => {
  await page.goto("/app/reviews");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("owner connects a store, imports reviews, and a second sync adds no duplicates", async ({ page }) => {
  await signUp(page, `owner-${Date.now()}@example.com`);
  await expect(page.getByRole("heading", { name: "Connect your store" })).toBeVisible();
  await page.getByRole("link", { name: "Connect WooCommerce" }).click();

  // Wrong key: clear error and nothing saved.
  await page.getByLabel("Store URL").fill(STORE);
  await page.getByLabel("Consumer key").fill("ck_wrong_key_000");
  await page.getByLabel("Consumer secret").fill("cs_wrong_secret_000");
  await page.getByRole("button", { name: "Test and connect" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "rejected the API key" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Test and connect" })).toBeVisible();

  // Right key.
  await page.getByLabel("Store URL").fill(STORE);
  await page.getByLabel("Consumer key").fill(KEY);
  await page.getByLabel("Consumer secret").fill(SECRET);
  await page.getByRole("button", { name: "Test and connect" }).click();
  await page.waitForURL("**/app");

  const count = async () => {
    const res = await page.request.get("/api/reviews");
    return (await res.json()).total as number;
  };
  await expect.poll(count, { timeout: 45_000 }).toBe(200);

  // Keys never appear in pages or API responses.
  await page.goto("/app/connect");
  const html = await page.content();
  expect(html).not.toContain(KEY);
  expect(html).not.toContain(SECRET);

  await page.getByRole("button", { name: "Sync now" }).click();
  await expect(page.getByText("Sync started.")).toBeVisible();
  await page.waitForTimeout(5_000);
  expect(await count()).toBe(200);
});

test("a user who requests another workspace's data gets a 404", async ({ page, request }) => {
  // Find a real insight id in the demo workspace (another workspace).
  await page.goto("/demo");
  const href = await page.getByRole("link", { name: "Start with the top problem" }).getAttribute("href");
  const insightId = href!.split("/").pop()!.split("?")[0];

  await signUp(page, `other-${Date.now()}@example.com`);
  const api = await page.request.get(`/api/insights/${insightId}`);
  expect(api.status()).toBe(404);
  const patch = await page.request.patch(`/api/insights/${insightId}`, { data: { decision: "approve" } });
  expect(patch.status()).toBe(404);
  const pageRes = await page.goto(`/app/insights/${insightId}`);
  expect(pageRes?.status()).toBe(404);
  void request;
});
