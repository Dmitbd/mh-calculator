import { expect, test } from "@playwright/test";

test("opens ranking from Home and filters the mobile campaign", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mh-calculator/");
  await page.getByText("Рейтинг героев", { exact: true }).click();
  await expect(page).toHaveURL(/\/hero-popularity\/?$/);
  await expect(page.getByText("Популярность по проходкам")).toBeVisible();
  const ranking = page.getByTestId("popularity-ranking");
  await expect(ranking.getByTestId("popularity-item-susanoo").getByText("4 564")).toBeVisible();
  await expect(ranking.getByTestId("popularity-item-susanoo").getByText("1 732")).toBeVisible();
  await expect(page.getByTestId("popularity-detail")).toHaveCount(0);
  await ranking.getByTestId("popularity-item-susanoo").getByRole("button", { name: "Инфо — Сусаноо" }).click();
  const detail = page.getByTestId("popularity-detail");
  await expect(detail.getByText("Сусаноо", { exact: true })).toHaveCount(0);
  await expect(detail.getByText("4 564", { exact: true })).toHaveCount(0);
  await expect(detail.getByText("1 732", { exact: true })).toHaveCount(0);
  const chapter69 = detail.getByTestId("popularity-chapter-69");
  await expect(chapter69.getByText("29 уровней", { exact: true })).toBeVisible();
  await expect(chapter69.getByText("39 / 172", { exact: true })).toBeVisible();
  await expect(chapter69.getByText("69–4", { exact: true })).toBeVisible();
  await expect(chapter69.getByRole("button")).toHaveCount(0);
  const chapter68 = detail.getByTestId("popularity-chapter-68");
  await expect(chapter68.getByText("65 / 134", { exact: true })).toBeVisible();
  await expect(chapter68.getByText("68–60", { exact: true })).toHaveCount(1);
  await expect(chapter68.getByText("3 / 3", { exact: true })).toHaveCount(0);
  const chapter64 = detail.getByTestId("popularity-chapter-64");
  await page.getByLabel("От этапа").fill("64-21");
  await page.getByLabel("До этапа").fill("64-21");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(ranking.getByTestId("popularity-item-susanoo").getByText("5", { exact: true })).toBeVisible();
  await expect(chapter64.getByText("1 уровень", { exact: true })).toBeVisible();
  await expect(chapter64.getByTestId("popularity-chapter-levels").getByText("64–21", { exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Другое" }).click();
  await expect(page.getByLabel("От этапа")).toHaveCount(0);
  await expect(page.getByText(/Данные о других режимах неполные/)).toBeVisible();
  await expect(ranking.getByTestId("popularity-item-iset").getByText("174", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByTestId("popularity-detail")).toBeVisible();
  await expect(page.getByText("По режимам")).toBeVisible();
  await expect(detail.getByText("Исида", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("switches between hero roles and lineup sizes and places names under portraits", async ({ page }) => {
  await page.setViewportSize({ width: 1105, height: 1039 });
  await page.goto("/mh-calculator/hero-popularity");
  await expect(page.getByText("Популярность по проходкам")).toBeVisible();
  const ranking = page.getByTestId("popularity-ranking");
  const sort = await ranking.getByTestId("popularity-sort").boundingBox();
  const search = await ranking.getByLabel("Поиск по героям").boundingBox();
  const panel = await ranking.boundingBox();
  const roleFilter = await ranking.getByTestId("popularity-roles").boundingBox();
  const detail = await page.getByTestId("popularity-detail").boundingBox();
  expect(roleFilter && sort && roleFilter.y + roleFilter.height <= sort.y).toBe(true);
  expect(sort && search && sort.y + sort.height <= search.y).toBe(true);
  expect(panel && detail && Math.abs(panel.width - detail.width) <= 40).toBe(true);
  expect(search && panel && search.width >= panel.width - 36).toBe(true);
  await expect(page.getByText("Проходки в выборке", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/По опубликованным победным боям|Обе границы включены/)).toHaveCount(0);
  await expect(page.getByTestId("popularity-detail").getByTestId("popularity-chapter-70")).toHaveCount(0);
  await expect(page.getByTestId("popularity-chapter-69").getByText("69–4", { exact: true })).toBeVisible();

  const roles = page.getByTestId("popularity-roles");
  await roles.getByRole("button", { name: "Поддержка" }).click();
  await expect(ranking.getByTestId("popularity-item-susanoo")).toHaveCount(0);
  await expect(ranking.getByTestId("popularity-item-iset")).toBeVisible();
  await page.getByLabel("От этапа").fill("51-19");
  await page.getByLabel("До этапа").fill("51-19");
  await page.getByRole("button", { name: "Применить" }).click();
  await ranking.getByRole("button", { name: "Построения" }).click();
  await expect(roles).toHaveCount(0);
  const sizes = page.getByTestId("popularity-sizes");
  const firstLineup = ranking.getByTestId("popularity-lineup").first();
  await expect(firstLineup.getByTestId("popularity-member")).toHaveCount(5);
  await sizes.getByRole("button", { name: "По 3" }).click();
  await expect(firstLineup.getByTestId("popularity-member")).toHaveCount(3);
  const firstMember = firstLineup.getByTestId("popularity-member").first();
  const portrait = await firstMember.getByTestId("popularity-member-icon").boundingBox();
  const name = await firstMember.getByText("Аполлон", { exact: true }).boundingBox();
  expect(portrait).not.toBeNull();
  expect(name).not.toBeNull();
  if (portrait && name) expect(name.y).toBeGreaterThanOrEqual(portrait.y + portrait.height);

  await page.setViewportSize({ width: 320, height: 800 });
  await sizes.getByRole("button", { name: "По 5" }).click();
  await expect(firstLineup.getByTestId("popularity-member")).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await ranking.getByRole("button", { name: "Герои" }).click();
  await expect(sizes).toHaveCount(0);
  await page.getByRole("button", { name: "Сбросить" }).click();
  await expect(ranking.getByTestId("popularity-item-iset")).toBeVisible();
  await expect(ranking.getByTestId("popularity-item-susanoo")).toHaveCount(0);
});

test("uses one scrolling page and explicit card details on a narrow desktop", async ({ page }) => {
  await page.setViewportSize({ width: 971, height: 831 });
  await page.goto("/mh-calculator/hero-popularity");
  const ranking = page.getByTestId("popularity-ranking");
  const card = ranking.getByTestId("popularity-item-susanoo");
  const detail = page.getByTestId("popularity-detail");
  await expect(ranking.getByTestId(/^popularity-item-/)).toHaveCount(57);
  await expect(detail).toHaveCount(0);
  await page.setViewportSize({ width: 679, height: 831 });
  const info = card.getByRole("button", { name: "Инфо — Сусаноо" });
  const button = await info.boundingBox();
  const name = await card.getByText("Сусаноо", { exact: true }).boundingBox();
  const stats = await card.getByText("Использовался", { exact: true }).boundingBox();
  expect(button && name && stats && button.x > name.x && button.y < stats.y).toBe(true);
  await info.click();
  await expect(detail).toBeVisible();
  expect(await card.evaluate(node => node.nextElementSibling?.getAttribute("data-testid"))).toBe("popularity-detail");
  const chapters = detail.getByTestId("popularity-chapters");
  await expect(chapters.getByTestId(/^popularity-chapter-[0-9]+$/)).toHaveCount(37);
  expect(await chapters.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
  await card.getByRole("button", { name: "Инфо — Сусаноо" }).click();
  await expect(detail).toHaveCount(0);
  await ranking.getByTestId("popularity-roles").getByRole("button", { name: "Поддержка" }).click();
  await expect(card).toHaveCount(0);
  await expect(ranking.getByTestId("popularity-item-iset")).toBeVisible();
  await expect(ranking.getByRole("button", { name: "Показать ещё" })).toHaveCount(0);
});

test("scrolls to the final constructions without rendering the full list at once", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mh-calculator/hero-popularity");
  const ranking = page.getByTestId("popularity-ranking");
  await ranking.getByRole("button", { name: "Построения" }).click();
  const cards = ranking.getByTestId(/^popularity-item-/);
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeLessThan(150);
  await cards.first().getByRole("button", { name: /^Инфо/ }).focus();
  for (let rank = 1; rank < 24; rank += 1) await page.keyboard.press("Tab");
  const nextInfo = cards.filter({ has: page.getByText("25", { exact: true }) })
    .getByRole("button", { name: /^Инфо/ });
  await expect(nextInfo).toBeAttached();
  await page.keyboard.press("Tab");
  await expect(nextInfo).toBeFocused();

  await ranking.getByRole("button", { name: "По 3" }).click();
  await expect(cards.first().getByTestId("popularity-member")).toHaveCount(3);
  expect(await cards.count()).toBeLessThan(150);
  await expect(ranking.getByRole("button", { name: "Показать ещё" })).toHaveCount(0);

  await ranking.evaluate(node => node.scrollIntoView({ block: "end" }));
  const last = ranking.getByText("2343", { exact: true });
  await expect(last).toBeAttached();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  expect(await cards.count()).toBeLessThan(150);

  await page.getByRole("button", { name: "Другое" }).click();
  await expect(page.getByText(/Данные о других режимах неполные/)).toBeVisible();
  await expect(cards.first()).toBeVisible();
  await ranking.evaluate(node => node.scrollIntoView({ block: "end" }));
  await expect(ranking.getByText("746", { exact: true })).toBeAttached();
});

test("reveals the desktop breakdown when a lower-ranked hero is selected", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 280 });
  await page.goto("/mh-calculator/hero-popularity");
  const from = page.getByLabel("От этапа");
  const apply = page.getByRole("button", { name: "Применить" });
  await from.fill("64-21");
  await page.getByLabel("До этапа").fill("64-21");
  await apply.click();
  await expect(page.getByText(/В выборке меньше 20 проходок/)).toBeVisible();
  await from.fill("invalid");
  await apply.click();
  const last = page.getByTestId("popularity-ranking").getByTestId(/^popularity-item-/).last();
  await last.scrollIntoViewIfNeeded();
  const detailTitle = page.getByRole("heading", { name: "Где используют" });
  await expect(detailTitle).not.toBeInViewport();
  await last.press("Enter");
  await expect(detailTitle).toBeInViewport();
});
