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
  await page.route("https://*/functions/v1/bootstrap", (route) =>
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

test("phone rankings load on scroll and preserve the chapter of an expanded row", async ({ page }) => {
  await page.goto("/mh-calculator/hero-popularity");
  const scroll = page.getByTestId("popularity-scroll");
  const first = page.getByTestId("popularity-item-susanoo");
  const oberon = page.getByTestId("popularity-item-oberon");
  await expect(first).toBeInViewport();
  await expect(oberon).toHaveCount(0);
  await scroll.evaluate((node) => { node.scrollTop = node.scrollHeight; });
  await oberon.getByRole("button").tap();
  await page.getByRole("button", { name: "Глава 39" }).tap();
  const selected = page.getByTestId("popularity-chapter-39");
  await expect(selected).toBeVisible();
  await scroll.evaluate((node) => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    node.scrollTop = 0;
  });
  await expect(first).toBeInViewport();
  await expect(selected).not.toBeInViewport();
  await scroll.evaluate((node) => { node.scrollTop = node.scrollHeight; });
  await expect(oberon).toBeAttached();
  await expect(selected).toBeVisible();
});

test("phone rankings keep the selected chapter when sorting or searching for the open hero", async ({ page }) => {
  await page.goto("/mh-calculator/hero-popularity");
  const info = page.getByTestId("popularity-item-susanoo").getByRole("button");
  await info.tap();
  await page.getByRole("button", { name: "Глава 64", exact: true }).tap();
  const selected = page.getByTestId("popularity-chapter-64");
  await expect(selected).toBeVisible();
  await page.getByRole("button", { name: "Уровни", exact: true }).tap();
  await expect(selected).toBeVisible();
  const search = page.getByLabel("Поиск по героям");
  await search.fill("Сусаноо");
  await expect(selected).toBeVisible();
  await search.fill("");
  await expect(selected).toBeVisible();
  await info.tap();
  await info.tap();
  await expect(page.getByTestId("popularity-chapter-69")).toBeVisible();
});
