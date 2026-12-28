const mockSearchParams = jest.fn();
const mockBuilderEntry = jest.fn((_props: unknown) => null);

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockSearchParams(),
}));

jest.mock("../admin/screens/BuilderEntryScreen", () => ({
  BuilderEntryScreen: (props: unknown) => mockBuilderEntry(props),
}));

import { render } from "@testing-library/react-native";

import BranchBuilderRoute from "../../../app/admin/branch-builder";

function routeProps(params: Record<string, string | string[]>) {
  mockSearchParams.mockReturnValue(params);
  mockBuilderEntry.mockClear();
  render(<BranchBuilderRoute />);
  return mockBuilderEntry.mock.calls[0][0];
}

test("forwards the edit mode and hero id to the deferred builder", () => {
  expect(routeProps({ mode: "edit", heroId: "bastet" })).toEqual({
    initialMode: "edit",
    initialHeroId: "bastet",
  });
});

test("uses the first values of repeated params and defaults an unknown mode to create", () => {
  expect(routeProps({ mode: ["unknown", "edit"], heroId: ["iset", "bastet"] })).toEqual({
    initialMode: "create",
    initialHeroId: "iset",
  });
});

test("distinguishes an empty hero id from a missing value or an empty array", () => {
  const defaults = { initialMode: "create", initialHeroId: null };
  expect(routeProps({})).toEqual(defaults);
  expect(routeProps({ mode: [], heroId: [] })).toEqual(defaults);
  expect(routeProps({ mode: "", heroId: "" })).toEqual({
    initialMode: "create",
    initialHeroId: "",
  });
});
