import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("the loading orbit runs before hydration and respects reduced motion", async ({ page }) => {
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route("**/*.js", async (route) => {
    await promise;
    await route.continue();
  });
  try {
    await page.goto("/mh-calculator/heroes", { waitUntil: "commit" });
    const orbit = page.locator('[data-mh-motion="orbit"]');
    await expect(orbit).toBeVisible();
    await expect(orbit).toHaveCSS("animation-name", "mh-orbit");
    const initial = await orbit.evaluate((node) => getComputedStyle(node).transform);
    await expect.poll(() => orbit.evaluate((node) => getComputedStyle(node).transform)).not.toBe(initial);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(orbit).toHaveCSS("animation-name", "none");
  } finally {
    resolve();
  }
});

test("a slow image never blocks the catalog and offscreen portraits load on scroll", async ({ page }) => {
  const { promise, resolve } = Promise.withResolvers<void>();
  const portraits = new Set<string>();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || message.text().includes("useNativeDriver")) {
      errors.push(message.text());
    }
  });
  await page.route("https://e2e.invalid/functions/v1/bootstrap", (route) =>
    route.fulfill({ json: { status: "unavailable" } }),
  );
  await page.route("**/img/**", async (route) => {
    const url = route.request().url();
    if (url.includes("/img/heroes/")) portraits.add(url);
    await promise;
    await route.continue();
  });
  try {
    await page.goto("/mh-calculator/heroes", { waitUntil: "domcontentloaded" });
    const cards = page.getByRole("button", { name: /^Открыть билд / });
    await expect(cards.first()).toBeInViewport();
    await expect.poll(() => portraits.size).toBeGreaterThan(0);
    const initial = portraits.size;
    expect(initial).toBeLessThan(await cards.count());
    await cards.last().scrollIntoViewIfNeeded();
    await expect.poll(() => portraits.size).toBeGreaterThan(initial);
    await cards.first().scrollIntoViewIfNeeded();
    await cards.first().tap();
    await expect(page.getByText("Пробуждение оружия", { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    resolve();
  }
});

test("phone rankings mount additional results on scroll", async ({ page }) => {
  await page.goto("/mh-calculator/hero-popularity");
  const entries = page.locator('[data-testid^="popularity-item-"]');
  await expect(entries.first()).toBeInViewport();
  const first = await entries.first().getAttribute("data-testid");
  const last = await entries.last().getAttribute("data-testid");
  await page.getByTestId("popularity-scroll").evaluate((node) => { node.scrollTop = node.scrollHeight; });
  await expect.poll(() => entries.last().getAttribute("data-testid")).not.toBe(last);
  await page.getByTestId("popularity-scroll").evaluate((node) => { node.scrollTop = 0; });
  await expect(entries.first()).toHaveAttribute("data-testid", first!);
  await expect(entries.first()).toBeInViewport();
});
