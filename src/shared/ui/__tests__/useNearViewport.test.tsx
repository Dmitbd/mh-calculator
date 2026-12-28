import { act, render, screen } from "@testing-library/react-native";
import { Platform, Text, View } from "react-native";

import { AppImage } from "../AppImage";
import { useNearViewport } from "../useNearViewport";

function Section({ label }: { label: string }) {
  const { ready, ref } = useNearViewport();
  return <View ref={ref}>{ready ? <Text>{label}</Text> : null}</View>;
}

const originalPlatform = Platform.OS;
const observerDescriptor = Object.getOwnPropertyDescriptor(globalThis, "IntersectionObserver");
const matchMediaDescriptor = Object.getOwnPropertyDescriptor(globalThis, "matchMedia");

afterEach(() => {
  Object.defineProperty(Platform, "OS", { value: originalPlatform });
  if (observerDescriptor) Object.defineProperty(globalThis, "IntersectionObserver", observerDescriptor);
  else Reflect.deleteProperty(globalThis, "IntersectionObserver");
  if (matchMediaDescriptor) Object.defineProperty(globalThis, "matchMedia", matchMediaDescriptor);
  else Reflect.deleteProperty(globalThis, "matchMedia");
});

test("keeps all content accessible without browser observation", () => {
  Object.defineProperty(Platform, "OS", { value: "web" });
  Object.defineProperty(globalThis, "IntersectionObserver", { configurable: true, value: undefined });
  render(<Section label="Read now" />);
  expect(screen.getByText("Read now")).toBeTruthy();
});

test("shares one phone observer, reveals only nearby sections and cleans up on unmount", () => {
  Object.defineProperty(Platform, "OS", { value: "web" });
  Object.defineProperty(globalThis, "matchMedia", {
    configurable: true,
    value: () => ({ matches: true }),
  });
  const observe = jest.fn();
  const unobserve = jest.fn();
  let notify!: IntersectionObserverCallback;
  const observer = { observe, unobserve } as unknown as IntersectionObserver;
  const createObserver = jest.fn((callback: IntersectionObserverCallback) => {
    notify = callback;
    return observer;
  });
  Object.defineProperty(globalThis, "IntersectionObserver", { configurable: true, value: createObserver });

  const view = render(<>
    <Section label="First" />
    <Section label="Last" />
    <AppImage
      accessibilityLabel="Deferred icon"
      width={44}
      height={44}
      loadingMode="static"
      testID="icon"
      source="/img/icon.png"
    />
  </>, {
    createNodeMock: () => ({}),
  });
  expect(createObserver).toHaveBeenCalledTimes(1);
  expect(observe).toHaveBeenCalledTimes(3);
  const [first, last, icon] = observe.mock.calls.map(([node]) => node);
  const enter = (target: Element, isIntersecting: boolean) =>
    act(() => notify([{ target, isIntersecting } as IntersectionObserverEntry], observer));
  enter(first, false);
  expect(screen.queryByText("First")).toBeNull();
  expect(screen.getByLabelText("Deferred icon")).toBeTruthy();
  expect(screen.queryByTestId("icon-placeholder")).toBeNull();
  enter(icon, true);
  expect(screen.getByTestId("icon-placeholder")).toBeTruthy();
  enter(first, true);
  expect(screen.getByText("First")).toBeTruthy();
  expect(screen.queryByText("Last")).toBeNull();
  expect(unobserve).toHaveBeenCalledWith(first);
  view.unmount();
  expect(unobserve).toHaveBeenCalledWith(last);
  enter(last, true);
});
