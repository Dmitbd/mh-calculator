const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { rmSync } = require("node:fs");
const { exportWeb } = require("../export-web.cjs");

jest.mock("node:child_process", () => ({ spawnSync: jest.fn() }));
jest.mock("node:fs", () => ({ rmSync: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  spawnSync.mockReturnValue({ status: 0 });
});

it("preserves release env and does not clear unrelated output", () => {
  expect(exportWeb("web")).toBe(0);
  expect(rmSync).not.toHaveBeenCalled();
  const [node, args, options] = spawnSync.mock.calls[0];
  expect(node).toBe(process.execPath);
  expect(args.slice(1)).toEqual(["export", "--platform", "web", "--clear", "--output-dir", "dist"]);
  expect(options.env).toEqual({ ...process.env, EXPO_NO_DOTENV: "1" });
});

it("isolates browser tests even when the local environment disables the server", () => {
  const previous = process.env;
  process.env = { ...previous, EXPO_PUBLIC_SERVER_ENABLED: "false" };
  try {
    exportWeb("e2e");
    expect(rmSync).toHaveBeenCalledWith(path.resolve("dist-e2e"), { force: true, recursive: true });
    expect(spawnSync.mock.calls[0][2].env).toMatchObject({
      EXPO_PUBLIC_SERVER_ENABLED: "true",
      EXPO_PUBLIC_SUPABASE_URL: "https://e2e.invalid",
      EXPO_PUBLIC_SUPABASE_ANON_KEY: "e2e-public-anon-key",
    });
    // Expo replaces literal process.env.EXPO_PUBLIC_* expressions during transforms.
    expect(process.env).toMatchObject({ EXPO_PUBLIC_SERVER_ENABLED: "false" });
  } finally {
    process.env = previous;
  }
});

it("rejects unknown modes before cleaning and propagates build errors", () => {
  expect(() => exportWeb("../")).toThrow("Expected web");
  expect(rmSync).not.toHaveBeenCalled();
  spawnSync.mockReturnValueOnce({ status: 2 });
  expect(exportWeb("clean")).toBe(2);
  expect(rmSync).toHaveBeenCalledWith(path.resolve("dist"), { force: true, recursive: true });
});
