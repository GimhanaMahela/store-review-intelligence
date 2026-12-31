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
  // The auth server allows 3 sign-ups per 10 seconds; a fast run has to wait its turn.
  const limited = page.getByText("Too many requests");
  await expect(async () => {
    await page.getByRole("button", { name: "Create account" }).click();
    await Promise.race([page.waitForURL("**/app", { timeout: 8_000 }), limited.waitFor({ timeout: 8_000 })]);
    await expect(page).toHaveURL(/\/app$/, { timeout: 500 });
  }).toPass({ intervals: [11_000], timeout: 45_000 });
}

/** Pictures in view that have not loaded (lazy ones further down are skipped). */
const brokenPictures = (page: Page) =>
  page.locator("img[data-product-image]").evaluateAll(
    (imgs) =>
      (imgs as HTMLImageElement[]).filter((i) => i.getBoundingClientRect().top < window.innerHeight && !(i.complete && i.naturalWidth > 0)).length,
  );

test("public demo: guided path from top problem to evidence, read-only, phone width", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Try the demo/ }).click();
  await expect(page.getByText("Sample data.")).toBeVisible();
  // Every product picture on the dashboard really loads.
  await expect(page.locator("img[data-product-image]").first()).toBeVisible();
  await expect.poll(() => brokenPictures(page)).toBe(0);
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

  // The last step of the sync brings each product's picture and price from the store.
  // (Checked on the product page: an open dashboard would start the AI analysis.)
  const hoodie = (await (await page.request.get("/api/reviews?q=zip")).json()).rows[0].product_id;
  await expect(async () => {
    await page.goto(`/app/products/${hoodie}`);
    await expect(page.getByText("$59.00")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByRole("img", { name: "Trail Hoodie" })).toHaveAttribute("src", `${STORE}/images/hoodie-blue.jpg`);
  await expect.poll(() => brokenPictures(page)).toBe(0);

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

test("demo: Ask your reviews shows verified answers and refuses to guess", async ({ page }) => {
  await page.goto("/demo/ask");
  await expect(page.getByRole("heading", { name: "Ask your reviews" })).toBeVisible();
  await expect(page.getByText("Verified").first()).toBeVisible();
  await expect(page.getByText("Not enough evidence", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ask" })).toHaveCount(0); // read-only
  await page.getByRole("link", { name: /Based on \d+ cited reviews/ }).first().click();
  await expect(page.getByText("Showing reviews for: one answer's citations")).toBeVisible();
});

test("owner imports a CSV: row errors first, then reviews saved once", async ({ page }) => {
  await signUp(page, `csv-${Date.now()}@example.com`);
  await page.goto("/app/connect");
  const csv = [
    "text,date,rating,product,email",
    "The zip broke,2026-11-01,1,Hoodie,a@example.com",
    "Zip jams,2026-11-02,2,Hoodie,b@example.com",
    "Zip came off,2026-11-03,1,Hoodie,c@example.com",
    ",2026-11-04,9,Hoodie,",
  ].join("\n");
  await page.getByLabel("CSV file").setInputFiles({ name: "reviews.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("3 of 4 rows are ready, 1 have errors")).toBeVisible();
  await expect(page.getByText(/Line 5: text is empty; rating must be/)).toBeVisible();
  await page.getByRole("button", { name: "Import 3 reviews" }).click();
  await expect(page.getByText("Imported 3 reviews")).toBeVisible();
  expect((await (await page.request.get("/api/reviews")).json()).total).toBe(3);
  // Same file again adds nothing.
  await page.getByLabel("CSV file").setInputFiles({ name: "reviews.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.getByRole("button", { name: "Import 3 reviews" }).click();
  await expect(page.getByText("Imported 0 reviews (3 were already imported)")).toBeVisible();
});

test("owner connects an MCP client with a token, and a revoked token stops working", async ({ page, request }) => {
  await signUp(page, `mcp-${Date.now()}@example.com`);
  // A store (here a CSV) is needed before the MCP card is shown.
  await page.goto("/app/connect");
  await page.getByLabel("CSV file").setInputFiles({
    name: "r.csv", mimeType: "text/csv",
    buffer: Buffer.from("text,date,rating,product\nZip broke,2026-11-01,1,Hoodie\n"),
  });
  await page.getByRole("button", { name: "Import 1 review" }).click();
  await expect(page.getByText("Imported 1 review")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Create token" }).click();
  const token = (await page.locator("code", { hasText: /^sri_/ }).textContent())!.trim();

  const rpc = (t: string, method: string, params = {}) =>
    request.post("/api/mcp", {
      headers: { Authorization: `Bearer ${t}`, Accept: "application/json, text/event-stream", "Content-Type": "application/json" },
      data: { jsonrpc: "2.0", id: 1, method, params },
    });
  const init = await rpc(token, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "e2e", version: "1" } });
  expect(init.status()).toBe(200);
  const tools = await (await rpc(token, "tools/list")).json();
  expect(tools.result.tools.map((t: { name: string }) => t.name).sort()).toEqual(["get_evidence", "list_products", "search_reviews", "top_problems"]);
  const search = await (await rpc(token, "tools/call", { name: "search_reviews", arguments: { query: "zip" } })).json();
  expect(JSON.parse(search.result.content[0].text).total).toBe(1);

  await page.reload();
  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByRole("button", { name: "Create token" })).toBeVisible();
  expect((await rpc(token, "tools/list")).status()).toBe(401);
});

test("new owner loads sample data, approves an insight, removes the data and can load it again", async ({ page }) => {
  await page.goto("/demo");
  const demoInsight = (await page.getByRole("link", { name: "Start with the top problem" }).getAttribute("href"))!.split("/").pop()!.split("?")[0];

  await signUp(page, `sample-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(page.getByText("You are looking at sample data.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Top problems" })).toBeVisible();
  const total = async () => (await (await page.request.get("/api/reviews")).json()).total as number;
  expect(await total()).toBe(200);

  // Loading twice is refused and adds nothing.
  expect((await page.request.post("/api/sample-data")).status()).toBe(409);
  expect(await total()).toBe(200);

  // The copy belongs to this workspace: own ids, drafts the owner can approve, evidence attached.
  const link = page.getByRole("link", { name: "Lid leaks", exact: true });
  expect(await link.getAttribute("href")).not.toContain(demoInsight);
  await link.click();
  await expect(page.getByRole("heading", { name: /Supporting reviews \([1-9]\d*\)/ })).toBeVisible();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Approved", { exact: true }).first()).toBeVisible();

  // Example answers come with their cited reviews.
  await page.goto("/app/ask");
  await page.getByRole("link", { name: /Based on \d+ cited reviews/ }).first().click();
  await expect(page.getByText("Showing reviews for: one answer's citations")).toBeVisible();

  // Remove everything, then load again.
  await page.goto("/app/connect");
  await page.getByRole("button", { name: "Remove sample data" }).click();
  // The card goes only after the page reloads its data, so the removal is finished.
  await expect(page.getByRole("heading", { name: "Sample Outdoor Store" })).toHaveCount(0);
  expect(await total()).toBe(0);
  await page.goto("/app/ask");
  await expect(page.getByRole("link", { name: /Based on \d+ cited reviews/ })).toHaveCount(0);
  await page.goto("/app");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(page.getByText("You are looking at sample data.")).toBeVisible();
  expect(await total()).toBe(200);
});

test("signed-out visitor cannot load sample data", async ({ request }) => {
  expect((await request.post("/api/sample-data")).status()).toBe(401);
});
