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
  await detail.getByRole("button", { name: /^Глава 64,/ }).click();
  await expect(detail.getByText("64–21", { exact: true })).toBeVisible();
  await page.getByLabel("От этапа").fill("64-21");
  await page.getByLabel("До этапа").fill("64-21");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(page.getByLabel("Проходки в выборке, 5", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Другое" }).click();
  await expect(page.getByLabel("От этапа")).toHaveCount(0);
  await expect(page.getByText(/Данные о других режимах неполные/)).toBeVisible();
  await expect(page.getByLabel("Проходки в выборке, 342", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByTestId("popularity-detail")).toBeVisible();
  await expect(page.getByText("По режимам")).toBeVisible();
  expect(errors).toEqual([]);
});
