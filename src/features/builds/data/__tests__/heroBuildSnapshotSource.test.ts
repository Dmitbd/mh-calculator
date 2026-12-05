import bastetBuild from "@/features/game-data/heroes/builds/bastet.json";

import {
  createHeroBuildSnapshot,
  parseHeroBuildSnapshot,
} from "../heroBuildSnapshot";

const mockReadSupabaseConfig = jest.fn();
const mockLoadRemoteHeroBuildSnapshot = jest.fn();
const mockSaveLastKnownGoodHeroBuildSnapshot = jest.fn();
const mockLoadLastKnownGoodHeroBuildSnapshot = jest.fn();

jest.mock("@/shared/lib/supabaseConfig", () => ({
  readSupabaseConfig: () => mockReadSupabaseConfig(),
}));
jest.mock("../heroBuildSnapshotRemote", () => ({
  loadRemoteHeroBuildSnapshot: (...args: unknown[]) =>
    mockLoadRemoteHeroBuildSnapshot(...args),
}));
jest.mock("../../storage/heroBuildSnapshotStorage", () => ({
  ...jest.requireActual("../../storage/heroBuildSnapshotStorage"),
  loadLastKnownGoodHeroBuildSnapshot: () => mockLoadLastKnownGoodHeroBuildSnapshot(),
  saveLastKnownGoodHeroBuildSnapshot: (...args: unknown[]) =>
    mockSaveLastKnownGoodHeroBuildSnapshot(...args),
}));

import bundledManifest from "../generated/hero-builds/manifest.json";

let source: typeof import("../heroBuildSnapshotSource");

const files = createHeroBuildSnapshot({
  contentUpdatedAt: "2026-06-22T18:10:50.213000Z",
  contentVersion: "hero-builds:aaaaaaaaaaaaaaaa",
  heroBuilds: [{ buildSet: bastetBuild, heroId: "bastet" }],
});
const manifest = {
  contentUpdatedAt: "2026-06-22T18:10:50.213000Z",
  contentVersion: "hero-builds:aaaaaaaaaaaaaaaa",
  resources: {
    heroBuilds: {
      etag: `sha256:${"a".repeat(64)}`,
      version: "hero-builds:aaaaaaaaaaaaaaaa",
    },
  },
  schemaVersion: 1 as const,
  status: "ok" as const,
};

beforeEach(() => {
  jest.resetModules();
  source = require("../heroBuildSnapshotSource");
  mockReadSupabaseConfig.mockReturnValue({
    anonKey: "secret",
    url: "https://example.supabase.co",
  });
  mockLoadRemoteHeroBuildSnapshot.mockReset();
  mockLoadRemoteHeroBuildSnapshot.mockResolvedValue({
    files,
    parsed: parseHeroBuildSnapshot(files.manifestJson, files.resourceJson),
  });
  mockSaveLastKnownGoodHeroBuildSnapshot.mockReset();
  mockLoadLastKnownGoodHeroBuildSnapshot.mockReset();
  mockLoadLastKnownGoodHeroBuildSnapshot.mockResolvedValue(null);
});

test("observes a detached persistence rejection without rejecting remote", async () => {
  mockSaveLastKnownGoodHeroBuildSnapshot.mockRejectedValue(
    new Error("storage failed"),
  );

  await expect(
    source.loadAndCacheRemoteHeroBuildSnapshot(manifest),
  ).resolves.toMatchObject({ source: "remote" });
  await Promise.resolve();
});

test("returns and deduplicates validated remote while persistence remains pending", async () => {
  mockSaveLastKnownGoodHeroBuildSnapshot.mockReturnValue(
    new Promise(() => undefined),
  );

  const first = source.loadAndCacheRemoteHeroBuildSnapshot(manifest);
  const second = source.loadAndCacheRemoteHeroBuildSnapshot(manifest);
  await expect(Promise.all([first, second])).resolves.toHaveLength(2);

  expect(mockLoadRemoteHeroBuildSnapshot).toHaveBeenCalledTimes(1);
  await expect(
    source.loadAndCacheRemoteHeroBuildSnapshot(manifest),
  ).resolves.toMatchObject({ source: "remote" });
  expect(mockLoadRemoteHeroBuildSnapshot).toHaveBeenCalledTimes(1);
  expect(mockSaveLastKnownGoodHeroBuildSnapshot).toHaveBeenCalledTimes(1);
});

test("a failed resource stays retryable and a validated resource is reused", async () => {
  mockLoadRemoteHeroBuildSnapshot.mockRejectedValueOnce(new Error("offline"));
  await expect(source.loadAndCacheRemoteHeroBuildSnapshot(manifest)).rejects.toThrow("offline");
  const accepted = await source.loadAndCacheRemoteHeroBuildSnapshot(manifest);
  await expect(source.loadAndCacheRemoteHeroBuildSnapshot(manifest)).resolves.toBe(accepted);
  expect(mockLoadRemoteHeroBuildSnapshot).toHaveBeenCalledTimes(2);
});

test("changed metadata or backend configuration requires a fresh resource", async () => {
  const accepted = await source.loadAndCacheRemoteHeroBuildSnapshot(manifest);
  const changed = { ...manifest, contentUpdatedAt: "2026-12-05T00:00:00.000000Z" };
  const refreshed = await source.loadAndCacheRemoteHeroBuildSnapshot(changed);
  expect(refreshed).not.toBe(accepted);
  mockReadSupabaseConfig.mockReturnValue({ anonKey: "other-public-key", url: "https://other.supabase.co" });
  await expect(source.loadAndCacheRemoteHeroBuildSnapshot(changed)).resolves.not.toBe(refreshed);
  expect(mockLoadRemoteHeroBuildSnapshot).toHaveBeenCalledTimes(3);
});

test("a late older request cannot replace the latest validated session resource", async () => {
  let release!: (value: unknown) => void;
  mockLoadRemoteHeroBuildSnapshot.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  const stale = source.loadAndCacheRemoteHeroBuildSnapshot(manifest);
  const changed = { ...manifest, contentUpdatedAt: "2026-12-05T00:00:00.000000Z" };
  const accepted = await source.loadAndCacheRemoteHeroBuildSnapshot(changed);
  release({ files, parsed: parseHeroBuildSnapshot(files.manifestJson, files.resourceJson) });
  await stale;
  await expect(source.loadAndCacheRemoteHeroBuildSnapshot(changed)).resolves.toBe(accepted);
  expect(mockLoadRemoteHeroBuildSnapshot).toHaveBeenCalledTimes(2);
});

test("an older browser cache cannot hide heroes in a newer bundled snapshot", async () => {
  mockLoadLastKnownGoodHeroBuildSnapshot.mockResolvedValue(parseHeroBuildSnapshot(files.manifestJson, files.resourceJson));
  const fallback = await source.loadHeroBuildSnapshotFallback();
  expect(fallback.source).toBe("bundled");
  expect(fallback.snapshot.heroBuilds.map(({ heroId }) => heroId)).toEqual(expect.arrayContaining([
    "belobog-chernobog", "ninhursag", "pandora", "prometheus",
  ]));
});

test("a newer compatible browser cache remains authoritative during a backend failure", async () => {
  const newer = createHeroBuildSnapshot({ contentUpdatedAt: "2026-12-05T00:00:00.000000Z", contentVersion: "newer", heroBuilds: [{ buildSet: bastetBuild, heroId: "bastet" }] });
  const parsed = parseHeroBuildSnapshot(newer.manifestJson, newer.resourceJson);
  mockLoadLastKnownGoodHeroBuildSnapshot.mockResolvedValue(parsed);
  await expect(source.loadHeroBuildSnapshotFallback()).resolves.toEqual({ snapshot: parsed, source: "last-known-good" });
  expect(parsed.manifest.contentUpdatedAt > bundledManifest.contentUpdatedAt).toBe(true);
});
