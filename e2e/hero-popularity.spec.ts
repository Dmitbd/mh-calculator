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
  await expect(ranking.getByRole("button", { name: "Сусаноо" }).getByText("4 564")).toBeVisible();
  await expect(ranking.getByRole("button", { name: "Сусаноо" }).getByText("1 732")).toBeVisible();
  await ranking.getByRole("button", { name: "Сусаноо" }).click();
  const detail = page.getByTestId("popularity-detail");
  const chapter69 = detail.getByTestId("popularity-chapter-69");
  await expect(chapter69.getByText("29 уровней", { exact: true })).toBeVisible();
  await expect(chapter69.getByText("39 / 172", { exact: true })).toHaveCount(0);
  const chapter64 = detail.getByTestId("popularity-chapter-64");
  await chapter64.getByRole("button", { name: "Показать уровни главы 64" }).click();
  await expect(chapter64.getByText("64–21", { exact: true })).toBeVisible();
  await chapter64.getByRole("button", { name: "Скрыть уровни главы 64" }).click();
  await expect(chapter64.getByText("64–21", { exact: true })).toHaveCount(0);
  await page.getByLabel("От этапа").fill("64-21");
  await page.getByLabel("До этапа").fill("64-21");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(ranking.getByRole("button", { name: "Сусаноо" }).getByText("5", { exact: true })).toBeVisible();
  await expect(chapter64.getByText("1 уровень", { exact: true })).toBeVisible();
  await chapter64.getByRole("button", { name: "Показать уровни главы 64" }).click();
  await expect(chapter64.getByText("64–21", { exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Другое" }).click();
  await expect(page.getByLabel("От этапа")).toHaveCount(0);
  await expect(page.getByText(/Данные о других режимах неполные/)).toBeVisible();
  await expect(ranking.getByRole("button", { name: "Исида" }).getByText("174", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByTestId("popularity-detail")).toBeVisible();
  await expect(page.getByText("По режимам")).toBeVisible();
  expect(errors).toEqual([]);
});

test("switches between hero roles and lineup sizes and places names under portraits", async ({ page }) => {
  await page.setViewportSize({ width: 1079, height: 923 });
  await page.goto("/mh-calculator/hero-popularity");
  await expect(page.getByText("Популярность по проходкам")).toBeVisible();
  const ranking = page.getByTestId("popularity-ranking");
  await expect(page.getByText("Проходки в выборке", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/По опубликованным победным боям|Обе границы включены/)).toHaveCount(0);
  await expect(page.getByTestId("popularity-detail").getByTestId("popularity-chapter-70")).toHaveCount(0);

  const roles = page.getByTestId("popularity-roles");
  await roles.getByRole("button", { name: "Поддержка" }).click();
  await expect(ranking.getByRole("button", { name: "Сусаноо" })).toHaveCount(0);
  await expect(ranking.getByRole("button", { name: "Исида" })).toBeVisible();
  await ranking.getByRole("button", { name: "Построения" }).click();
  await expect(roles).toHaveCount(0);
  const sizes = page.getByTestId("popularity-sizes");
  const firstLineup = ranking.getByTestId("popularity-lineup").first();
  await expect(firstLineup.getByTestId("popularity-member")).toHaveCount(5);
  await sizes.getByRole("button", { name: "По 3" }).click();
  await expect(firstLineup.getByTestId("popularity-member")).toHaveCount(3);
  const firstMember = firstLineup.getByTestId("popularity-member").first();
  const portrait = await firstMember.getByTestId("popularity-member-icon").boundingBox();
  const name = await firstMember.getByText("Ода Нобунага", { exact: true }).boundingBox();
  expect(portrait).not.toBeNull();
  expect(name).not.toBeNull();
  if (portrait && name) expect(name.y).toBeGreaterThanOrEqual(portrait.y + portrait.height);

  await page.setViewportSize({ width: 320, height: 800 });
  await sizes.getByRole("button", { name: "По 5" }).click();
  await expect(firstLineup.getByTestId("popularity-member")).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await ranking.getByRole("button", { name: "Герои" }).click();
  await expect(sizes).toHaveCount(0);
  await expect(ranking.getByRole("button", { name: "Исида" })).toBeVisible();
  await expect(ranking.getByRole("button", { name: "Сусаноо" })).toHaveCount(0);
});
