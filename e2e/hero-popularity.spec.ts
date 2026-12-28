import { expect, test, type Locator, type Page } from "@playwright/test";

const ranking = (page: Page) => page.getByTestId("popularity-ranking");
const entries = (page: Page) => ranking(page).getByTestId(/^popularity-item-/);
const info = (page: Page, name: string) => ranking(page).getByRole("button", { name: `Инфо — ${name}` });
const panel = (page: Page) => page.getByTestId("popularity-filters");
const filterButton = (page: Page) => page.getByRole("button", { name: "Фильтры", exact: true });

async function applyRange(page: Page, from: string, to: string) {
  await filterButton(page).click();
  await panel(page).getByLabel("От этапа").fill(from);
  await panel(page).getByLabel("До этапа").fill(to);
  await panel(page).getByRole("button", { name: "Применить" }).click();
}

async function bounds(locator: Locator) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  if (!box) throw new Error("Visible control has no bounds");
  return { ...box, right: box.x + box.width, bottom: box.y + box.height, center: box.y + box.height / 2 };
}

test("opens ranking from Home and preserves the campaign range across modes", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });

  await page.setViewportSize({ width: 360, height: 812 });
  await page.goto("/mh-calculator/");
  await page.getByText("Рейтинг героев", { exact: true }).click();
  await expect(page).toHaveURL(/\/hero-popularity\/?$/);
  const susanoo = ranking(page).getByTestId("popularity-item-susanoo");
  await expect(susanoo.getByText("4 564")).toBeVisible();
  await expect(susanoo.getByText("1 732")).toBeVisible();
  await expect(page.getByTestId("popularity-detail")).toHaveCount(0);
  await expect(susanoo.getByLabel("Проходки, 4 564")).toBeVisible();
  await info(page, "Сусаноо").click();
  await expect(info(page, "Сусаноо")).toHaveAttribute("aria-expanded", "true");
  const detail = page.getByTestId("popularity-detail");
  const chapter69 = detail.getByTestId("popularity-chapter-69");
  await expect(chapter69.getByText("29 уровней")).toBeVisible();
  await expect(chapter69.getByText("39 / 172")).toBeVisible();
  await expect(chapter69.getByText("69–4", { exact: true })).toBeVisible();
  await detail.getByRole("button", { name: "Глава 64", exact: true }).click();
  await expect(detail.getByTestId("popularity-chapter-64").getByTestId("popularity-chapter-levels")).toBeVisible();

  await applyRange(page, "64-21", "64-21");
  await expect(susanoo.getByText("5", { exact: true })).toBeVisible();
  await expect(detail.getByTestId("popularity-chapter-64").getByText("1 уровень")).toBeVisible();
  await page.getByRole("combobox", { name: "Режим" }).selectOption("other");
  await expect(page.getByText(/Данные о других режимах неполные/)).toBeVisible();
  await expect(ranking(page).getByTestId("popularity-item-iset").getByText("174")).toBeVisible();
  await filterButton(page).click();
  await expect(panel(page).getByLabel("От этапа")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await info(page, "Исида").click();
  await expect(detail.getByText("42 / 86")).toBeVisible();
  await page.getByRole("combobox", { name: "Режим" }).selectOption("campaign");
  await expect(susanoo.getByText("5", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("uses the dark calculator palette across the ranking, filters and details", async ({ page }) => {
  await page.goto("/mh-calculator/hero-popularity");
  await expect(page.getByTestId("popularity-scroll").locator("..")).toHaveCSS("background-color", "rgb(20, 13, 11)");
  await expect(ranking(page)).toHaveCSS("background-color", "rgb(42, 22, 14)");
  await filterButton(page).click();
  await expect(panel(page)).toHaveCSS("background-color", "rgb(42, 22, 14)");
  const role = panel(page).getByRole("combobox", { name: "Роль" });
  await expect(role).toHaveCSS("color-scheme", "dark");
  await expect(role).toHaveCSS("background-color", "rgb(32, 18, 13)");
  await expect(panel(page).getByLabel("От этапа")).toHaveCSS("color", "rgb(255, 243, 209)");
  const apply = panel(page).getByRole("button", { name: "Применить" });
  await expect(apply).toHaveCSS("background-color", "rgb(240, 195, 106)");
  await expect(apply.getByText("Применить")).toHaveCSS("color", "rgb(20, 13, 11)");
  await page.keyboard.press("Escape");
  await info(page, "Сусаноо").click();
  await expect(page.getByTestId("popularity-detail")).toHaveCSS("background-color", "rgb(36, 22, 16)");
});

for (const width of [320, 336, 360, 768, 1024, 1440]) {
  test(`keeps filter controls aligned and preserves the table and scroll at ${width}px`, { tag: width >= 768 ? "@wide" : [] }, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/mh-calculator/hero-popularity");
    const table = page.getByTestId("popularity-table");
    const scroll = page.getByTestId("popularity-scroll");
    const trigger = filterButton(page);
    await expect(entries(page).first()).toBeVisible();
    await scroll.evaluate((node) => { node.scrollTop = 13; });
    const readScroll = () => scroll.evaluate((node) => ({ top: node.scrollTop, height: node.scrollHeight, width: node.scrollWidth }));
    const before = { trigger: await bounds(trigger), table: await bounds(table), scroll: await readScroll() };
    await trigger.click();
    await expect(panel(page)).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const position = await bounds(panel(page));
    const role = await bounds(panel(page).getByRole("combobox", { name: "Роль" }));
    const icon = await bounds(panel(page).getByTestId("popularity-role-chevron"));
    const from = await bounds(panel(page).getByLabel("От этапа"));
    const to = await bounds(panel(page).getByLabel("До этапа"));
    const reset = await bounds(panel(page).getByRole("button", { name: "Сбросить" }));
    const apply = await bounds(panel(page).getByRole("button", { name: "Применить" }));

    expect(position.right).toBeCloseTo(before.trigger.right, 0);
    expect(position.y).toBeGreaterThanOrEqual(before.trigger.bottom);
    expect(position.x).toBeGreaterThanOrEqual(0);
    expect(position.right).toBeLessThanOrEqual(width);
    expect(role.y).toBeCloseTo(from.y, 0);
    expect(to.y).toBeCloseTo(from.y, 0);
    expect(role.height).toBeCloseTo(44, 0);
    expect(from.height).toBeCloseTo(44, 0);
    expect(icon.center).toBeCloseTo(role.center, 0);
    expect(role.right - icon.right).toBeCloseTo(8, 0);
    expect(from.x - role.right).toBeCloseTo(8, 0);
    expect(to.x - from.right).toBeCloseTo(8, 0);
    expect(apply.x - reset.right).toBeCloseTo(8, 0);
    expect(apply.right).toBeCloseTo(to.right, 0);
    expect(reset.width).toBeCloseTo(apply.width, 0);
    expect(reset.center).toBeCloseTo(apply.center, 0);

    const roleChoice = panel(page).getByRole("combobox", { name: "Роль" });
    await roleChoice.selectOption({ label: "Поддержка" });
    const spareTextWidth = await roleChoice.evaluate((node: HTMLSelectElement) => {
      const style = getComputedStyle(node);
      const canvas = document.createElement("canvas").getContext("2d");
      if (!canvas) throw new Error("Could not measure the role label");
      canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const occupied = canvas.measureText(node.selectedOptions[0].label).width +
        parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) +
        parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
      return node.getBoundingClientRect().width - occupied;
    });
    expect(spareTextWidth).toBeGreaterThanOrEqual(2);
    expect(await bounds(table)).toEqual(before.table);
    expect(await readScroll()).toEqual(before.scroll);

    await panel(page).getByLabel("От этапа").fill("64-21");
    await panel(page).getByLabel("До этапа").fill("63");
    await panel(page).getByRole("button", { name: "Применить" }).click();
    const error = await bounds(panel(page).getByRole("alert"));
    expect((await bounds(panel(page).getByRole("button", { name: "Применить" }))).y).toBeGreaterThan(error.bottom);
    expect(await bounds(table)).toEqual(before.table);
    expect(await readScroll()).toEqual(before.scroll);
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await readScroll()).toEqual(before.scroll);
    await expect(ranking(page).getByTestId("popularity-item-susanoo")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test("switches chapter on tablet without moving the grid and compares two chapters on desktop", { tag: "@wide" }, async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/mh-calculator/hero-popularity");
  await info(page, "Сусаноо").click();
  const detail = page.getByTestId("popularity-detail");
  await expect(detail.getByTestId("popularity-chapter-69").getByText("69–4", { exact: true })).toBeVisible();
  const grid = detail.getByTestId("popularity-chapter-options");
  const before = await bounds(grid);
  await detail.getByRole("button", { name: "Глава 68" }).click();
  await expect(detail.getByText("68–60", { exact: true })).toBeVisible();
  expect(await bounds(grid)).toEqual(before);

  await page.setViewportSize({ width: 1280, height: 900 });
  const rightChapter = detail.getByRole("button", { name: "Справа", exact: true });
  await expect(rightChapter).toBeVisible();
  const first = await bounds(detail.getByTestId("popularity-chapter-68"));
  const second = await bounds(detail.getByTestId("popularity-chapter-69"));
  expect(first.right).toBeLessThan(second.x);
  expect(first.y).toBeCloseTo(second.y, 0);
  await expect(detail.getByText("69–4", { exact: true })).toBeVisible();
  await rightChapter.click();
  await detail.getByRole("button", { name: "Глава 64", exact: true }).click();
  await expect(detail.getByTestId("popularity-chapter-64").getByText("64–21", { exact: true })).toBeVisible();
  await expect(detail.getByTestId("popularity-chapter-68")).toBeVisible();
  await detail.getByRole("button", { name: "Глава 68", exact: true }).click();
  await expect(detail.getByTestId("popularity-chapter-68").getByText("Справа")).toBeVisible();
  await expect(detail.getByTestId("popularity-chapter-64").getByText("Слева")).toBeVisible();
});

for (const width of [320, 871, 1440]) {
  test(`shows every chapter above the selected data at ${width}px`, { tag: width >= 768 ? "@wide" : [] }, async ({ page }) => {
    await page.setViewportSize({ width, height: 831 });
    await page.goto("/mh-calculator/hero-popularity");
    await info(page, "Исида").click();
    const detail = page.getByTestId("popularity-detail");
    const grid = detail.getByTestId("popularity-chapter-options");
    const tiles = grid.getByRole("button");
    await expect(detail.getByText("36 глав")).toBeVisible();
    await expect(tiles).toHaveCount(36);
    await expect(detail.getByRole("combobox")).toHaveCount(0);
    await expect(detail.getByRole("button", { name: /ещё|свернуть/i })).toHaveCount(0);

    const geometry = () => tiles.evaluateAll((elements) => {
      const bounds = elements[0].parentElement!.getBoundingClientRect();
      const rects = elements.map((element) => element.getBoundingClientRect());
      return {
        aligned: rects.every((rect, index) => rect.width >= 44 && rect.height >= 44 &&
          rect.x >= bounds.x && rect.right <= bounds.right &&
          (!index || rect.top >= rects[index - 1].bottom || rect.x >= rects[index - 1].right)),
        positions: rects.map((rect) => [rect.x - bounds.x, rect.y - bounds.y]),
      };
    });
    const before = await geometry();
    expect(before.aligned).toBe(true);
    expect((await bounds(detail.getByTestId("popularity-selected-chapters"))).y).toBeGreaterThan((await bounds(grid)).bottom);
    const firstChapter = grid.getByRole("button", { name: "Глава 3", exact: true });
    await firstChapter.click();
    await expect(firstChapter).toHaveAttribute("aria-pressed", "true");
    const shortChapter = detail.getByTestId("popularity-chapter-3");
    const level = shortChapter.getByText("3–46", { exact: true });
    await expect(level).toBeVisible();
    expect((await bounds(shortChapter)).bottom - (await bounds(level)).bottom).toBeLessThanOrEqual(10);
    expect(await geometry()).toEqual(before);
    if (width === 1440) {
      expect((await bounds(shortChapter)).height).toBeLessThan((await bounds(detail.getByTestId("popularity-chapter-69"))).height);
    }
  });
}

test("supports both composition sizes, names, roles and metric sorting", { tag: "@wide" }, async ({ page }) => {
  await page.setViewportSize({ width: 1105, height: 900 });
  await page.goto("/mh-calculator/hero-popularity");
  await filterButton(page).click();
  await panel(page).getByRole("combobox", { name: "Роль" }).selectOption({ label: "Поддержка" });
  await panel(page).getByRole("button", { name: "Применить" }).click();
  await expect(ranking(page).getByTestId("popularity-item-susanoo")).toHaveCount(0);
  await expect(ranking(page).getByTestId("popularity-item-iset").getByText("1", { exact: true })).toBeVisible();
  await applyRange(page, "51-19", "51-19");
  await ranking(page).getByRole("button", { name: "Построения" }).click();
  const firstLineup = ranking(page).getByTestId("popularity-lineup").first();
  await expect(firstLineup.getByTestId("popularity-member")).toHaveCount(5);
  const select = page.getByRole("combobox", { name: "Размер состава" });
  await select.selectOption("cores");
  await expect(firstLineup.getByTestId("popularity-member")).toHaveCount(3);
  const member = firstLineup.getByTestId("popularity-member").first();
  const portrait = await bounds(member.getByTestId("popularity-member-icon"));
  const name = await bounds(member.getByText("Аполлон", { exact: true }));
  expect(name.y).toBeGreaterThanOrEqual(portrait.bottom);
  await ranking(page).getByRole("button", { name: "Разные уровни" }).click();

  await page.setViewportSize({ width: 320, height: 800 });
  await select.selectOption("teams");
  await expect(firstLineup.getByTestId("popularity-member")).toHaveCount(5);
  await entries(page).first().getByRole("button", { name: /^Инфо/ }).click();
  await expect(page.getByTestId("popularity-detail").getByText("Аполлон", { exact: true })).toBeVisible();
  await ranking(page).getByRole("button", { name: "Герои" }).click();
  await filterButton(page).click();
  await expect(panel(page).getByRole("combobox", { name: "Роль" })).toHaveValue("support");
  await panel(page).getByRole("button", { name: "Сбросить" }).click();
  await expect(ranking(page).getByTestId("popularity-item-iset")).toBeVisible();
  await expect(ranking(page).getByTestId("popularity-item-susanoo")).toHaveCount(0);
});

test("scrolls to the final compositions without rendering the full list at once", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mh-calculator/hero-popularity");
  await ranking(page).getByRole("button", { name: "Построения" }).click();
  const cards = entries(page);
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeLessThan(150);
  await cards.first().getByRole("button", { name: /^Инфо/ }).focus();
  for (let rank = 1; rank < 24; rank += 1) await page.keyboard.press("Tab");
  const next = cards.nth(24).getByRole("button", { name: /^Инфо/ });
  await expect(next).toBeAttached();
  await page.keyboard.press("Tab");
  await expect(next).toBeFocused();

  await page.getByRole("combobox", { name: "Размер состава" }).selectOption("cores");
  await expect(cards.first().getByTestId("popularity-member")).toHaveCount(3);
  await ranking(page).evaluate((node) => node.scrollIntoView({ block: "end" }));
  const last = ranking(page).getByText("2343", { exact: true });
  await expect(last).toBeAttached();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  expect(await last.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const text = range.getBoundingClientRect();
    return range.getClientRects().length === 1 && text.width <= node.getBoundingClientRect().width;
  })).toBe(true);
  expect(await cards.count()).toBeLessThan(150);

  await page.getByRole("combobox", { name: "Режим" }).selectOption("other");
  await expect(page.getByText(/Данные о других режимах неполные/)).toBeVisible();
  await expect(filterButton(page)).toHaveCount(0);
  await expect(cards.first()).toBeVisible();
  await ranking(page).evaluate((node) => node.scrollIntoView({ block: "end" }));
  await expect(ranking(page).getByText("746", { exact: true })).toBeAttached();
});

test("keeps all five portraits inside the row on a very narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 300, height: 800 });
  await page.goto("/mh-calculator/hero-popularity");
  await ranking(page).getByRole("button", { name: "Построения" }).click();
  const row = entries(page).first();
  const button = await bounds(row.getByRole("button", { name: /^Инфо/ }));
  const portraits = row.getByTestId("popularity-member-icon");
  await expect(portraits).toHaveCount(5);
  for (const portrait of await portraits.all()) {
    const rect = await bounds(portrait);
    expect(rect.right).toBeLessThanOrEqual(button.right - 16);
    expect(rect.bottom).toBeLessThanOrEqual(button.bottom);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(300);
});


test("dismisses the filter overlay when keyboard focus leaves it", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 812 });
  await page.goto("/mh-calculator/hero-popularity");
  await filterButton(page).press("Enter");
  await expect(panel(page)).toBeVisible();
  for (const control of [
    panel(page).getByRole("combobox", { name: "Роль" }),
    panel(page).getByLabel("От этапа"),
    panel(page).getByLabel("До этапа"),
    panel(page).getByRole("button", { name: "Сбросить" }),
    panel(page).getByRole("button", { name: "Применить" }),
  ]) {
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Как считаются показатели" })).toBeFocused();
});
