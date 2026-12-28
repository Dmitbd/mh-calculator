import { act, renderHook } from "@testing-library/react-native";

import { useCalculatorPersistence } from "../useCalculatorPersistence";

test("one failed write does not block the next write or another calculator", async () => {
  const first = renderHook(useCalculatorPersistence);
  const second = renderHook(useCalculatorPersistence);
  const starts: string[] = [];
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => { release = resolve; });

  await act(async () => {
    const failing = first.result.current.persist(async () => {
      starts.push("first");
      await blocked;
      throw new Error("storage unavailable");
    });
    const queued = first.result.current.persist(async () => { starts.push("next"); });
    await second.result.current.persist(async () => { starts.push("independent"); });
    expect(starts).toEqual(["first", "independent"]);
    release();
    await Promise.all([failing, queued]);
  });
  expect(starts).toEqual(["first", "independent", "next"]);
  expect(first.result.current.storageError).toBeNull();
  expect(second.result.current.storageError).toBeNull();
});
