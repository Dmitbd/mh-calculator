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
  expect(screen.queryByText("Проходки в выборке")).toBeNull();
  expect(within(screen.getByTestId("popularity-sort")).getByRole("button", { name: "Использовался" })).toBeTruthy();
  expect(within(screen.getByTestId("popularity-sort")).getByRole("button", { name: "Пройденные уровни" })).toBeTruthy();
  const leader = screen.getByRole("button", { name: "Сусаноо" });
  expect(within(leader).getByText("4 564")).toBeTruthy();
  expect(within(leader).getByText("1 732")).toBeTruthy();
  expect(within(leader).queryByText(/%/)).toBeNull();
  changeRange("64-21", "64-21");
  expect(within(screen.getByRole("button", { name: "Сусаноо" })).getByText("5")).toBeTruthy();

  fireEvent.press(screen.getByRole("button", { name: "Другое" }));
  expect(screen.queryByLabelText("От этапа")).toBeNull();
  expect(screen.queryByLabelText("До этапа")).toBeNull();
  expect(screen.getByText(/Данные о других режимах неполные/)).toBeTruthy();
  expect(within(screen.getByRole("button", { name: "Исида" })).getByText("174")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Исида" }));
  const detail = within(screen.getByTestId("popularity-detail"));
  expect(detail.getByText("По режимам")).toBeTruthy();
  expect(detail.getByText("Хроники")).toBeTruthy();
  expect(detail.getByText("42 / 86")).toBeTruthy();


  fireEvent.press(screen.getByRole("button", { name: "Кампания" }));
  expect(within(screen.getByRole("button", { name: "Сусаноо" })).getByText("5")).toBeTruthy();
});

test("supports inclusive chapter ranges, validation, reset, and empty search", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");

  changeRange("64", "64");
  expect(within(screen.getByRole("button", { name: "Пандора" })).getByText("232")).toBeTruthy();
  changeRange("64", "63");
  expect(screen.getByRole("alert")).toHaveTextContent("Начальный этап позже конечного.");
  expect(within(screen.getByRole("button", { name: "Пандора" })).getByText("232")).toBeTruthy();
  changeRange("пример", "");
  expect(screen.getByRole("alert")).toHaveTextContent(/Укажи главу/);
  fireEvent.press(screen.getByRole("button", { name: "Сбросить" }));
  expect(within(screen.getByRole("button", { name: "Сусаноо" })).getByText("4 564")).toBeTruthy();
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
  const chapter69 = within(detail).getByTestId("popularity-chapter-69");
  expect(within(chapter69).getByText("29 уровней")).toBeTruthy();
  expect(within(chapter69).queryByText("39 / 172")).toBeNull();
  expect(within(detail).queryByText("Глава 70")).toBeNull();
  const chapter64 = within(detail).getByTestId("popularity-chapter-64");
  expect(within(chapter64).queryByText("64–21")).toBeNull();
  fireEvent.press(within(chapter64).getByRole("button", { name: "Показать уровни главы 64" }));
  expect(within(chapter64).getAllByText("64–21")).toHaveLength(1);
  expect(within(chapter69).getByText("Глава 69")).toBeTruthy();
  fireEvent.press(within(chapter64).getByRole("button", { name: "Скрыть уровни главы 64" }));
  expect(within(chapter64).queryByText("64–21")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Построения" }));
  expect(screen.queryByTestId("popularity-roles")).toBeNull();
  expect(screen.getByRole("button", { name: "По 5", selected: true })).toBeTruthy();
  const firstLineup = screen.getAllByTestId("popularity-lineup")[0];
  const members = within(firstLineup).getAllByTestId("popularity-member");
  expect(members).toHaveLength(5);
  expect(within(members[0]).getByText("Аполлон")).toBeTruthy();
  expect(within(members[0]).getByTestId("popularity-member-icon")).toBeTruthy();
  expect(screen.getByText(/сколько победных проходок было с этим составом/)).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "По 3" }));
  expect(within(screen.getAllByTestId("popularity-lineup")[0]).getAllByTestId("popularity-member")).toHaveLength(3);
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

test("shows role filters only for heroes and ranks within the selected role", async () => {
  renderScreen();
  await screen.findByText("Популярность по проходкам");
  expect(screen.queryByText(/По опубликованным победным боям/)).toBeNull();
  expect(screen.queryByText(/Обе границы включены/)).toBeNull();
  expect(screen.queryByTestId("popularity-sizes")).toBeNull();

  const roles = within(screen.getByTestId("popularity-roles"));
  fireEvent.press(roles.getByRole("button", { name: "Поддержка" }));
  expect(screen.queryByRole("button", { name: "Сусаноо" })).toBeNull();
  expect(within(screen.getByRole("button", { name: "Исида" })).getByText("1")).toBeTruthy();
  fireEvent.press(roles.getByRole("button", { name: "Маг" }));
  expect(screen.queryByRole("button", { name: "Исида" })).toBeNull();
  expect(screen.getByRole("button", { name: "Прометей" })).toBeTruthy();

  fireEvent.press(screen.getByRole("button", { name: "Построения" }));
  expect(screen.queryByTestId("popularity-roles")).toBeNull();
  expect(screen.getByTestId("popularity-sizes")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Герои" }));
  expect(screen.queryByTestId("popularity-sizes")).toBeNull();
  expect(roles.getByRole("button", { name: "Маг", selected: true })).toBeTruthy();
  fireEvent.press(roles.getByRole("button", { name: "Все роли" }));
  expect(screen.getByRole("button", { name: "Сусаноо" })).toBeTruthy();
});
