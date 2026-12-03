jest.mock("expo-router", () => ({ router: { canGoBack: () => false, replace: jest.fn() } }));

jest.mock("../screens/loadPopularityContent", () => ({
  loadPopularityContent: jest.fn(async () =>
    jest.requireActual("../components/PopularityContent").PopularityContent
  ),
}));

import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import HeroPopularityScreen from "../screens/HeroPopularityScreen";
import { loadPopularityContent } from "../screens/loadPopularityContent";

function renderScreen() {
  render(
    <SafeAreaProvider initialMetrics={{
      frame: { x: 0, y: 0, width: 375, height: 812 },
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
    }}>
      <HeroPopularityScreen />
    </SafeAreaProvider>,
  );
}

function changeRange(from: string, to: string) {
  fireEvent.changeText(screen.getByLabelText("От этапа"), from);
  fireEvent.changeText(screen.getByLabelText("До этапа"), to);
  fireEvent.press(screen.getByRole("button", { name: "Применить" }));
}

test("shows the reviewed campaign by default and switches to Other without stage filters", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");
  expect(screen.getByLabelText("Проходки в выборке, 7 200")).toBeTruthy();
  expect(within(screen.getByTestId("popularity-sort")).getByRole("button", { name: "Использовался" })).toBeTruthy();
  expect(within(screen.getByTestId("popularity-sort")).getByRole("button", { name: "Пройденные уровни" })).toBeTruthy();
  const leader = screen.getByRole("button", { name: "Сусаноо" });
  expect(within(leader).getByText("4 564")).toBeTruthy();
  expect(within(leader).getByText("1 732")).toBeTruthy();
  expect(within(leader).queryByText(/%/)).toBeNull();
  changeRange("64-21", "64-21");
  expect(screen.getByLabelText("Проходки в выборке, 5")).toBeTruthy();

  fireEvent.press(screen.getByRole("button", { name: "Другое" }));
  expect(screen.queryByLabelText("От этапа")).toBeNull();
  expect(screen.queryByLabelText("До этапа")).toBeNull();
  expect(screen.getByText(/Данные о других режимах неполные/)).toBeTruthy();
  expect(screen.getByLabelText("Проходки в выборке, 342")).toBeTruthy();

  fireEvent.press(screen.getByRole("button", { name: "Кампания" }));
  expect(screen.getByLabelText("Проходки в выборке, 5")).toBeTruthy();
});

test("supports inclusive chapter ranges, validation, reset, and empty search", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");

  changeRange("64", "64");
  expect(screen.getByLabelText("Проходки в выборке, 251")).toBeTruthy();
  changeRange("64", "63");
  expect(screen.getByRole("alert")).toHaveTextContent("Начальный этап позже конечного.");
  expect(screen.getByLabelText("Проходки в выборке, 251")).toBeTruthy();
  changeRange("пример", "");
  expect(screen.getByRole("alert")).toHaveTextContent(/Укажи главу/);
  fireEvent.press(screen.getByRole("button", { name: "Сбросить" }));
  expect(screen.getByLabelText("Проходки в выборке, 7 200")).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();

  fireEvent.changeText(screen.getByLabelText("Поиск по героям"), "sUsAnoO");
  const list = screen.getByTestId("popularity-ranking");
  expect(within(list).getByRole("button", { name: "Сусаноо" })).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("Поиск по героям"), "zzzzzz");
  expect(screen.getByText("По этому запросу ничего не найдено.")).toBeTruthy();
  changeRange("999", "999");
  expect(screen.getByText("В выбранном диапазоне нет проходок.")).toBeTruthy();
});

test("opens chapter and level details and keeps both composition rankings", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");
  fireEvent.press(screen.getByRole("button", { name: "Сусаноо" }));
  const detail = screen.getByTestId("popularity-detail");
  fireEvent.press(within(detail).getByRole("button", { name: /Глава 64,/ }));
  expect(within(detail).getByText("Глава 64 · уровни")).toBeTruthy();
  expect(within(detail).getByText("64–21")).toBeTruthy();
  fireEvent.press(within(detail).getByRole("button", { name: "К главам" }));
  expect(within(detail).getByText("По главам")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Пятёрки" }));
  expect(screen.getByText(/сколько победных проходок было с этим составом/)).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Тройки" }));
  expect(screen.getByText(/Тройка может повторяться/)).toBeTruthy();
  fireEvent.press(within(screen.getByTestId("popularity-sort")).getByRole("button", { name: "Пройденные уровни" }));
  fireEvent.press(screen.getByRole("button", { name: "Показать ещё" }));
});

test("offers a retry when the report chunk cannot load", async () => {
  jest.mocked(loadPopularityContent).mockRejectedValueOnce(new Error("load failed"));
  renderScreen();
  expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось загрузить рейтинг.");
  fireEvent.press(screen.getByRole("button", { name: "Повторить" }));
  expect(await screen.findByText("Популярность по проходкам")).toBeTruthy();
});
