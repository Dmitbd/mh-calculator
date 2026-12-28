import type { DataBootstrapManifest } from "./dataBootstrap";
import { readSupabaseConfig } from "@/shared/lib/supabaseConfig";

import {
  parseHeroBuildSnapshot,
  type ParsedHeroBuildSnapshot,
} from "./heroBuildSnapshot";
import { loadRemoteHeroBuildSnapshot } from "./heroBuildSnapshotRemote";
import {
  compareHeroBuildSnapshotFreshness,
  loadLastKnownGoodHeroBuildSnapshot,
  saveLastKnownGoodHeroBuildSnapshot,
} from "../storage/heroBuildSnapshotStorage";

import bundledManifest from "./generated/hero-builds/manifest.json";
import bundledResource from "./generated/hero-builds/hero-builds.json";

export type HeroBuildSnapshotSource = {
  snapshot: ParsedHeroBuildSnapshot;
  source: "bundled" | "last-known-good" | "remote";
};

let remoteInFlight: {
  key: string;
  promise: Promise<HeroBuildSnapshotSource>;
} | null = null;
let cachedRemote: { key: string; value: HeroBuildSnapshotSource } | null = null;
let bundledSnapshot: ParsedHeroBuildSnapshot | null = null;

export async function loadHeroBuildSnapshotFallback(
  onBundled?: (source: HeroBuildSnapshotSource) => void,
): Promise<HeroBuildSnapshotSource> {
  const bundled = getBundledSnapshot();
  onBundled?.({ snapshot: bundled, source: "bundled" });
  const lastKnownGood = await loadLastKnownGoodHeroBuildSnapshot();
  if (lastKnownGood && compareHeroBuildSnapshotFreshness(lastKnownGood, bundled) >= 0) {
    return { snapshot: lastKnownGood, source: "last-known-good" };
  }
  return { snapshot: bundled, source: "bundled" };
}

export async function loadAndCacheRemoteHeroBuildSnapshot(
  manifest: DataBootstrapManifest,
): Promise<HeroBuildSnapshotSource> {
  const config = readSupabaseConfig();
  if (!config) {
    throw new Error("Remote hero build snapshot is not configured");
  }
  const key = `${config.url}\n${config.anonKey}\n${manifest.contentVersion}\n${manifest.contentUpdatedAt}\n${manifest.resources.heroBuilds.etag}`;
  if (cachedRemote?.key === key) {
    return cachedRemote.value;
  }
  if (remoteInFlight?.key !== key) {
    const promise = loadRemoteHeroBuildSnapshot({ config, manifest })
      .then(({ files, parsed }) => {
        const value: HeroBuildSnapshotSource = { snapshot: parsed, source: "remote" };
        // A late request for older metadata must not evict the current snapshot.
        if (remoteInFlight?.promise === promise) cachedRemote = { key, value };
        persistLastKnownGoodInBackground(files);
        return value;
      })
      .finally(() => {
        if (remoteInFlight?.promise === promise) remoteInFlight = null;
      });
    remoteInFlight = { key, promise };
  }
  return remoteInFlight.promise;
}

function persistLastKnownGoodInBackground(
  files: Parameters<typeof saveLastKnownGoodHeroBuildSnapshot>[0],
): void {
  try {
    void saveLastKnownGoodHeroBuildSnapshot(files).catch(() => {
      // A persistence failure must not hide a fully validated remote resource.
    });
  } catch {
    // Injectable adapters may fail synchronously before returning a promise.
  }
}

export function getBuildSetFromSnapshot(
  source: HeroBuildSnapshotSource,
  heroId: string,
) {
  return (
    source.snapshot.heroBuilds.find((entry) => entry.heroId === heroId)
      ?.buildSet ?? null
  );
}

function getBundledSnapshot(): ParsedHeroBuildSnapshot {
  bundledSnapshot ??= parseBundledHeroBuildSnapshot(bundledManifest, bundledResource);
  return bundledSnapshot;
}

export function parseBundledHeroBuildSnapshot(
  rawManifest: unknown,
  rawResource: unknown,
): ParsedHeroBuildSnapshot {
  return parseHeroBuildSnapshot(
    `${JSON.stringify(rawManifest)}\n`,
    `${JSON.stringify(rawResource)}\n`,
  );
}
