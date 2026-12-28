import { waitForBuilderRead } from "../api/waitForBuilderRead";

describe("initial builder reads", () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test("a late result cannot replace the timeout", async () => {
    let finish!: (value: string) => void;
    const read = new Promise<string>((resolve) => { finish = resolve; });
    const result = waitForBuilderRead(read);
    jest.advanceTimersByTime(7_000);
    await expect(result).rejects.toThrow("Время ожидания истекло.");
    finish("late");
    await expect(result).rejects.toThrow("Время ожидания истекло.");
    expect(jest.getTimerCount()).toBe(0);
  });

  test("completion and error both clear the deadline", async () => {
    await expect(waitForBuilderRead(Promise.resolve(null))).resolves.toBeNull();
    await expect(waitForBuilderRead(Promise.reject(new Error("read")))).rejects.toThrow("read");
    expect(jest.getTimerCount()).toBe(0);
  });
});
