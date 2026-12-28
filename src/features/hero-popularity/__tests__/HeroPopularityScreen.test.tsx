jest.mock("react-native/Libraries/Components/View/View", () => {
  const { createElement, forwardRef } = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: forwardRef((props: object, ref) => createElement("View", { ...props, ref })),
  };
});

jest.mock("expo-router", () => ({ router: { canGoBack: () => false, replace: jest.fn() } }));

jest.mock("../screens/loadPopularityContent", () => {
  // Loading and compiling the local data fixture belongs to suite setup. The
  // screen still receives its component asynchronously and can retry a rejection.
  const { PopularityContent } = jest.requireActual("../components/PopularityContent");
  return { loadPopularityContent: jest.fn(async () => PopularityContent) };
});

import { act, fireEvent, render, screen, within, type RenderOptions } from "@testing-library/react-native";
import { Dimensions, Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import HeroPopularityScreen from "../screens/HeroPopularityScreen";
import { loadPopularityContent } from "../screens/loadPopularityContent";

function renderScreen(options?: RenderOptions) {
  return render(
    <SafeAreaProvider initialMetrics={{
      frame: { x: 0, y: 0, width: 375, height: 812 },
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
    }}>
      <HeroPopularityScreen />
    </SafeAreaProvider>,
    options,
  );
}

const card = (id: string) => screen.getByTestId(`popularity-item-${id}`);
const openDetails = (id: string) => fireEvent.press(within(card(id)).getByRole("button", { name: /^Инфо/ }));
const filterButton = () => screen.getByRole("button", { name: "Фильтры" });
const openFilters = () => {
  if (!screen.queryByTestId("popularity-filters")) fireEvent.press(filterButton());
};

function choose(label: string, current: string, choice: string) {
  fireEvent.press(screen.getByRole("button", { name: `${label}: ${current}` }));
  fireEvent.press(screen.getByRole("radio", { name: choice }));
}

function applyRole(current: string, next: string) {
  openFilters();
  choose("Роль", current, next);
  fireEvent.press(screen.getByRole("button", { name: "Применить" }));
}

function changeRange(from: string, to: string) {
  openFilters();
  fireEvent.changeText(screen.getByLabelText("От этапа"), from);
  fireEvent.changeText(screen.getByLabelText("До этапа"), to);
  fireEvent.press(screen.getByRole("button", { name: "Применить" }));
}

test("shows the reviewed campaign by default and switches to Other without stage filters", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");
  expect(screen.queryByText("Проходки в выборке")).toBeNull();
  expect(screen.getAllByTestId(/^popularity-item-/)).toHaveLength(57);
  expect(screen.queryByRole("button", { name: "Показать ещё" })).toBeNull();
  expect(within(screen.getByTestId("popularity-sort")).getByRole("button", { name: "Проходки" })).toBeTruthy();
  expect(within(screen.getByTestId("popularity-sort")).getByRole("button", { name: /уровни/i })).toBeTruthy();
  const leader = card("susanoo");
  expect(within(leader).getByText("4 564")).toBeTruthy();
  expect(within(leader).getByText("1 732")).toBeTruthy();
  expect(within(leader).queryByText(/%/)).toBeNull();
  changeRange("64-21", "64-21");
  expect(within(card("susanoo")).getByText("5")).toBeTruthy();

  choose("Режим", "Кампания", "Другое");
  expect(screen.queryByLabelText("От этапа")).toBeNull();
  expect(screen.queryByLabelText("До этапа")).toBeNull();
  expect(screen.getByText(/Данные о других режимах неполные/)).toBeTruthy();
  expect(within(card("iset")).getByText("174")).toBeTruthy();
  openDetails("iset");
  const detail = within(screen.getByTestId("popularity-detail"));
  expect(detail.getByText("По режимам")).toBeTruthy();
  expect(detail.getByText("Хроники")).toBeTruthy();
  expect(detail.getByText("42 / 86")).toBeTruthy();

  choose("Режим", "Другое", "Кампания");
  expect(within(card("susanoo")).getByText("5")).toBeTruthy();
});

test("shows the campaign limits as placeholders in empty stage fields", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");
  openFilters();

  expect(screen.getByLabelText("От этапа")).toHaveProp("placeholder", "1-1");
  expect(screen.getByLabelText("До этапа")).toHaveProp("placeholder", "70-60");
  expect(screen.getByLabelText("От этапа")).toHaveProp("value", "");
  expect(screen.getByLabelText("До этапа")).toHaveProp("value", "");

  changeRange("", "64");
  openFilters();
  expect(screen.getByLabelText("От этапа")).toHaveProp("value", "");
  expect(screen.getByLabelText("До этапа")).toHaveProp("value", "64");
  expect(screen.getByLabelText("До этапа")).toHaveProp("placeholder", "70-60");
});

test("supports inclusive chapter ranges, validation, reset, and empty search", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");

  changeRange("64", "64");
  expect(within(card("pandora")).getByText("232")).toBeTruthy();
  changeRange("64", "63");
  expect(screen.getByRole("alert")).toHaveTextContent("Начальный этап позже конечного.");
  expect(within(card("pandora")).getByText("232")).toBeTruthy();
  changeRange("пример", "");
  expect(screen.getByRole("alert")).toHaveTextContent(/Укажи главу/);
  fireEvent.press(screen.getByRole("button", { name: "Сбросить" }));
  expect(within(card("susanoo")).getByText("4 564")).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();

  fireEvent.changeText(screen.getByLabelText("Поиск по героям"), "sUsAnoO");
  const list = screen.getByTestId("popularity-ranking");
  expect(within(list).getByTestId("popularity-item-susanoo")).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("Поиск по героям"), "zzzzzz");
  expect(screen.getByText("По этому запросу ничего не найдено.")).toBeTruthy();
  changeRange("999", "999");
  expect(screen.getByText("В выбранном диапазоне нет проходок.")).toBeTruthy();
});

test("opens chapter and level details and keeps both composition rankings", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");
  fireEvent(screen.getByTestId("popularity-ranking"), "layout", { nativeEvent: { layout: { width: 336 } } });
  expect(screen.queryByTestId("popularity-detail")).toBeNull();
  openDetails("susanoo");
  const detail = within(screen.getByTestId("popularity-detail"));
  expect(detail.queryByText("Сусаноо")).toBeNull();
  expect(detail.queryByText("4 564")).toBeNull();
  expect(detail.queryByText("1 732")).toBeNull();
  expect(detail.getByText("37 глав")).toBeTruthy();
  const chapters = within(detail.getByTestId("popularity-chapter-options"));
  expect(chapters.getAllByRole("button")).toHaveLength(37);
  const chapter69 = within(detail.getByTestId("popularity-chapter-69"));
  expect(chapter69.getByText("29 уровней")).toBeTruthy();
  expect(chapter69.getByText("39 / 172")).toBeTruthy();
  expect(chapter69.getByText("69–4")).toBeTruthy();
  expect(chapters.queryByRole("button", { name: "Глава 70" })).toBeNull();
  fireEvent.press(chapters.getByRole("button", { name: "Глава 68" }));
  const chapter68 = within(detail.getByTestId("popularity-chapter-68"));
  expect(chapter68.getByText("65 / 134")).toBeTruthy();
  expect(chapter68.getAllByText("68–60")).toHaveLength(1);
  expect(chapter68.queryByText("3 / 3")).toBeNull();
  expect(detail.queryByText("69–4")).toBeNull();
  fireEvent.press(chapters.getByRole("button", { name: "Глава 3" }));
  expect(within(detail.getByTestId("popularity-chapter-3")).getByText("3–46")).toBeTruthy();
  changeRange("51-19", "51-19");
  fireEvent.press(screen.getByRole("button", { name: "Построения" }));
  expect(screen.queryByTestId("popularity-roles")).toBeNull();
  expect(screen.getByRole("button", { name: "Размер состава: По 5" })).toBeTruthy();
  const firstLineup = screen.getAllByTestId("popularity-lineup")[0];
  const members = within(firstLineup).getAllByTestId("popularity-member");
  expect(members).toHaveLength(5);
  expect(within(members[0]).queryByText("Аполлон")).toBeNull();
  expect(within(members[0]).getByTestId("popularity-member-icon")).toBeTruthy();
  fireEvent.press(screen.getAllByRole("button", { name: /^Инфо/ })[0]);
  expect(within(screen.getByTestId("popularity-detail")).getByText("Аполлон")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Как считаются показатели" }));
  expect(screen.getByText(/сколько победных проходок было с этим составом/)).toBeTruthy();
  choose("Размер состава", "По 5", "По 3");
  expect(within(screen.getAllByTestId("popularity-lineup")[0]).getAllByTestId("popularity-member")).toHaveLength(3);
  expect(screen.getByText(/Тройка может повторяться/)).toBeTruthy();
  fireEvent.press(within(screen.getByTestId("popularity-sort")).getByRole("button", { name: /уровни/i }));
  expect(screen.queryByRole("button", { name: "Показать ещё" })).toBeNull();
});

test("offers a retry when the report chunk cannot load", async () => {
  jest.mocked(loadPopularityContent).mockRejectedValueOnce(new Error("load failed"));
  renderScreen();
  expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось загрузить рейтинг.");
  fireEvent.press(screen.getByRole("button", { name: "Повторить" }));
  expect(await screen.findByText("Популярность по проходкам")).toBeTruthy();
});

test("shows role filters only for heroes and ranks within the selected role", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");
  expect(screen.queryByText(/По опубликованным победным боям/)).toBeNull();
  expect(screen.queryByText(/Обе границы включены/)).toBeNull();
  expect(screen.queryByTestId("popularity-sizes")).toBeNull();

  applyRole("Все роли", "Поддержка");
  expect(screen.queryByTestId("popularity-item-susanoo")).toBeNull();
  expect(within(card("iset")).getByText("1")).toBeTruthy();
  applyRole("Поддержка", "Маг");
  expect(screen.queryByTestId("popularity-item-iset")).toBeNull();
  expect(card("prometheus")).toBeTruthy();

  changeRange("64-21", "64-21");
  fireEvent.press(screen.getByRole("button", { name: "Построения" }));
  openFilters();
  expect(screen.queryByTestId("popularity-roles")).toBeNull();
  expect(screen.getByTestId("popularity-sizes")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Герои" }));
  expect(screen.queryByTestId("popularity-sizes")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Снять фильтр «Маг»" }));
  expect(card("susanoo")).toBeTruthy();
});

test("keeps an expanded phone chapter while unmounting inactive windows on scroll", async () => {
  const platform = jest.replaceProperty(Platform, "OS", "web");
  const window = Dimensions.get("window");
  Dimensions.set({ window: { ...window, width: 390 }, screen: Dimensions.get("screen") });
  const original = Object.getOwnPropertyDescriptor(globalThis, "IntersectionObserver");
  const observers: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
  class ViewportObserver {
    constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
      observers.push(callback);
    }
    observe() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "IntersectionObserver", { configurable: true, value: ViewportObserver });
  const mounted = renderScreen({ createNodeMock: () => ({
    ownerDocument: { activeElement: null },
    offsetHeight: 4800,
    contains: () => false,
    focus: () => {},
  }) });
  try {
    await screen.findByText("Популярность по проходкам");
    expect(screen.queryByTestId("popularity-item-oberon")).toBeNull();
    act(() => observers[1]([{ isIntersecting: true }]));
    openDetails("oberon");
    fireEvent.press(screen.getByRole("button", { name: "Глава 39" }));
    act(() => observers[1]([{ isIntersecting: false }]));
    expect(screen.getByTestId("popularity-chapter-39")).toBeTruthy();

    openDetails("susanoo");
    expect(screen.getByTestId("popularity-chapter-69")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Глава 64" }));
    fireEvent.press(screen.getByRole("button", { name: "Уровни" }));
    expect(screen.getByTestId("popularity-chapter-64")).toBeTruthy();
    const search = screen.getByLabelText("Поиск по героям");
    fireEvent.changeText(search, "Сусаноо");
    expect(screen.getByTestId("popularity-chapter-64")).toBeTruthy();
    fireEvent.changeText(search, "");
    expect(screen.getByTestId("popularity-chapter-64")).toBeTruthy();
    openDetails("susanoo");
    openDetails("susanoo");
    expect(screen.getByTestId("popularity-chapter-69")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Глава 64" }));
    changeRange("63", "69");
    expect(screen.getByTestId("popularity-chapter-69")).toBeTruthy();
    changeRange("", "");

    observers.length = 0;
    fireEvent.press(screen.getByRole("button", { name: "Построения" }));
    const ranking = within(screen.getByTestId("popularity-ranking"));
    expect(ranking.queryByText("25", { exact: true })).toBeNull();
    act(() => observers[0]([{ isIntersecting: true }]));
    expect(ranking.getByText("25", { exact: true })).toBeTruthy();
    act(() => observers[0]([{ isIntersecting: false }]));
    expect(ranking.queryByText("25", { exact: true })).toBeNull();
  } finally {
    mounted.unmount();
    platform.restore();
    Dimensions.set({ window, screen: Dimensions.get("screen") });
    if (original) Object.defineProperty(globalThis, "IntersectionObserver", original);
    else Reflect.deleteProperty(globalThis, "IntersectionObserver");
  }
});

test("opens both desktop chapters under the selected hero and selects an older chapter", async () => {
  const window = Dimensions.get("window");
  Dimensions.set({ window: { ...window, width: 1105 }, screen: Dimensions.get("screen") });
  const mounted = renderScreen();
  try {
    await screen.findByText("Популярность по проходкам");
    openDetails("susanoo");
    const detail = within(screen.getByTestId("popularity-detail"));
    expect(detail.getByText("69–4")).toBeTruthy();
    expect(detail.getByText("68–60")).toBeTruthy();
    fireEvent.press(detail.getByRole("button", { name: "Справа" }));
    fireEvent.press(detail.getByRole("button", { name: "Глава 64" }));
    expect(detail.getByText("64–21")).toBeTruthy();
    expect(detail.getByText("69–4")).toBeTruthy();
    fireEvent.press(detail.getByRole("button", { name: "Слева" }));
    fireEvent.press(detail.getByRole("button", { name: "Глава 68" }));
    expect(detail.getByText("68–60")).toBeTruthy();
    fireEvent.press(detail.getByRole("button", { name: "Глава 64" }));
    expect(within(detail.getByTestId("popularity-chapter-64")).getByText("Слева")).toBeTruthy();
    expect(within(detail.getByTestId("popularity-chapter-68")).getByText("Справа")).toBeTruthy();
    openDetails("odin");
    const odin = within(screen.getByTestId("popularity-detail"));
    expect(odin.queryByText("69–4")).toBeNull();
    expect(odin.getByText("66–12")).toBeTruthy();
  } finally {
    mounted.unmount();
    Dimensions.set({ window, screen: Dimensions.get("screen") });
  }
});

test("shows all stages of the selected chapter on tablet", async () => {
  const window = Dimensions.get("window");
  Dimensions.set({ window: { ...window, width: 768 }, screen: Dimensions.get("screen") });
  const mounted = renderScreen();
  try {
    await screen.findByText("Популярность по проходкам");
    openDetails("susanoo");
    const detail = within(screen.getByTestId("popularity-detail"));
    expect(detail.getByText("69–4")).toBeTruthy();
    expect(detail.queryByText("68–60")).toBeNull();
    fireEvent.press(detail.getByRole("button", { name: "Глава 68" }));
    expect(detail.getByText("68–60")).toBeTruthy();
    fireEvent.press(detail.getByRole("button", { name: "Глава 64" }));
    expect(detail.getByText("64–21")).toBeTruthy();
    changeRange("3", "7");
    const filteredDetail = within(screen.getByTestId("popularity-detail"));
    expect(filteredDetail.getByText("2 главы")).toBeTruthy();
    expect(filteredDetail.queryByRole("button", { name: "Глава 64" })).toBeNull();
    expect(filteredDetail.getByText("7–55")).toBeTruthy();
  } finally {
    mounted.unmount();
    Dimensions.set({ window, screen: Dimensions.get("screen") });
  }
});

test("keeps the applied ranking when an unfinished filter is closed", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");

  const filters = () => screen.getByRole("button", { name: "Фильтры" });
  expect(screen.queryByLabelText("От этапа")).toBeNull();
  fireEvent.press(filters());
  fireEvent.changeText(screen.getByLabelText("От этапа"), "64-21");
  fireEvent.press(filters());
  expect(screen.queryByLabelText("От этапа")).toBeNull();
  expect(within(card("susanoo")).getByText("4 564")).toBeTruthy();

  fireEvent.press(filters());
  expect(screen.getByLabelText("От этапа").props.value).toBe("");
});

test("cancels the native select and dismisses a filter without applying its draft", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");

  openFilters();
  fireEvent.press(screen.getByRole("button", { name: "Роль: Все роли" }));
  fireEvent.press(screen.getByRole("button", { name: "Закрыть" }));
  expect(screen.getByRole("button", { name: "Роль: Все роли" })).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Закрыть фильтры" }));
  expect(screen.queryByTestId("popularity-filters")).toBeNull();
  expect(card("susanoo")).toBeTruthy();
});

test("supports a web dropdown and dismisses its filters with Escape or an outside press", async () => {
  const platform = jest.replaceProperty(Platform, "OS", "web");
  const documentProperty = Object.getOwnPropertyDescriptor(globalThis, "document");
  const nodeProperty = Object.getOwnPropertyDescriptor(globalThis, "Node");
  const documentTarget = new EventTarget();
  Object.defineProperty(globalThis, "document", { configurable: true, value: documentTarget });
  Object.defineProperty(globalThis, "Node", { configurable: true, value: EventTarget });
  const focus = jest.fn();
  const mounted = renderScreen({ createNodeMock: () => ({ contains: () => false, focus }) });
  try {
    await screen.findByText("Популярность по проходкам");
    openFilters();
    const select = within(screen.getByTestId("popularity-filters")).UNSAFE_getByProps({ "aria-label": "Роль" });
    fireEvent(select, "change", { currentTarget: { value: "support" } });
    fireEvent.press(screen.getByRole("button", { name: "Применить" }));
    expect(screen.queryByTestId("popularity-item-susanoo")).toBeNull();
    expect(card("iset")).toBeTruthy();

    openFilters();
    act(() => { documentTarget.dispatchEvent(new Event("pointerdown")); });
    expect(screen.queryByTestId("popularity-filters")).toBeNull();
    openFilters();
    const escape = Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" });
    act(() => { documentTarget.dispatchEvent(escape); });
    expect(screen.queryByTestId("popularity-filters")).toBeNull();
    expect(escape.defaultPrevented).toBe(true);
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
  } finally {
    mounted.unmount();
    platform.restore();
    if (documentProperty) Object.defineProperty(globalThis, "document", documentProperty);
    else Reflect.deleteProperty(globalThis, "document");
    if (nodeProperty) Object.defineProperty(globalThis, "Node", nodeProperty);
    else Reflect.deleteProperty(globalThis, "Node");
  }
});
