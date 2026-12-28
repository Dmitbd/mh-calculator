import { useCallback, useEffect, useRef, useState } from "react";

import {
  isHeroBuildSnapshotRemoteTimeoutError,
  loadAndCacheRemoteHeroBuildSnapshot,
  loadDataBootstrap,
  loadHeroBuildSnapshotFallback,
  type BootstrapFallbackReason,
} from "@/features/builds";
import { isServerEnabled, readSupabaseConfig } from "@/shared/lib/supabaseConfig";
import { reportHeroBuildFallbackSelected } from "../model/heroBuildDiagnostics";
import {
  acceptBootstrap,
  acceptResource,
  beginBootstrap,
  beginResource,
  createSourceSelectionState,
  rejectBootstrap,
  rejectResource,
  showLocalResource,
} from "../model/sourceSelection";

const SLOW_REQUEST_MS = 400;
const TOAST_MS = 1_500;
const notices = {
  pending: { kind: "info", message: "Загружаем данные с сервера…" },
  success: { kind: "success", message: "Данные загружены с сервера." },
  local: { kind: "info", message: "Используются локальные данные." },
} as const;

type Snapshot = Awaited<ReturnType<typeof loadHeroBuildSnapshotFallback>>;

/** One request per mounted catalog or keyed detail. Transport is shared across screens. */
export function useHeroBuildSource<T>(
  fallback: T,
  select: (snapshot: Snapshot) => T,
  heroId?: string,
) {
  const [selection, setSelection] = useState(() =>
    createSourceSelectionState({ heroBuilds: fallback }),
  );
  const [notice, setNotice] = useState<keyof typeof notices | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const localRead = useRef<Promise<Snapshot> | null>(null);
  const visibleLocal = useRef<Snapshot | null>(null);

  useEffect(() => {
    if (!notice || notice === "pending") return;
    const timer = setTimeout(() => setNotice(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const load = useCallback((force: boolean) => {
    cancel.current?.();
    let active = true;
    let pending = force;
    let localStarted = false;
    let acceptedRemote = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    cancel.current = () => {
      active = false;
      clearTimeout(timer);
    };

    function showLocal() {
      if (localStarted) return;
      localStarted = true;
      // Show the validated bundled snapshot even if storage is unresponsive.
      // Only a newer local generation can replace it before remote acceptance.
      function publish(snapshot: Snapshot) {
        if (!active || acceptedRemote || visibleLocal.current?.snapshot === snapshot.snapshot) return;
        visibleLocal.current = snapshot;
        const data = select(snapshot);
        setSelection((state) => showLocalResource(state, "heroBuilds", data));
      }
      // The storage read belongs to the mounted screen. A retry takes over its
      // result without replaying the bundled preview or restarting storage.
      localRead.current ??= loadHeroBuildSnapshotFallback(publish);
      void localRead.current.then(publish).catch(() => {
        // Keep the accepted data or the built-in catalog if storage fails.
      });
    }

    function fail(reason: BootstrapFallbackReason, bootstrapFailed: boolean) {
      clearTimeout(timer);
      reportHeroBuildFallbackSelected({
        ...(heroId ? { heroId } : { route: "/heroes" }),
        reason,
      });
      if (reason !== "not-configured" || !isServerEnabled()) showLocal();
      setSelection((state) => rejectResource(
        bootstrapFailed ? rejectBootstrap(state, reason) : state,
        "heroBuilds",
        reason,
      ));
      setNotice("local");
    }

    if (!readSupabaseConfig()) {
      fail("not-configured", true);
      return;
    }

    if (force) {
      setNotice("pending");
      setSelection((state) => beginResource(beginBootstrap(state), "heroBuilds"));
      showLocal();
    } else {
      timer = setTimeout(() => {
        pending = true;
        showLocal();
        setNotice("pending");
      }, SLOW_REQUEST_MS);
    }

    async function refresh() {
      let bootstrapFailed = true;
      try {
        const bootstrap = await loadDataBootstrap(force ? { force: true } : {});
        if (!active) return;
        if (bootstrap.source === "fallback") {
          fail(bootstrap.reason, true);
          return;
        }
        bootstrapFailed = false;
        setSelection((state) => beginResource(
          acceptBootstrap(state, bootstrap.manifest),
          "heroBuilds",
        ));
        const remote = await loadAndCacheRemoteHeroBuildSnapshot(bootstrap.manifest);
        if (!active) return;
        clearTimeout(timer);
        const data = select(remote);
        acceptedRemote = true;
        setSelection((state) => acceptResource(state, "heroBuilds", data));
        setNotice(pending ? "success" : null);
      } catch (error) {
        if (active) {
          fail(isHeroBuildSnapshotRemoteTimeoutError(error) ? "timeout" : "network", bootstrapFailed);
        }
      }
    }

    void refresh();
  }, [heroId, select]);

  useEffect(() => {
    load(false);
    return () => cancel.current?.();
  }, [load]);

  const resource = selection.resources.heroBuilds;
  return {
    resource,
    notice: notice && notices[notice],
    retry: resource.error && resource.error !== "not-configured"
      ? () => load(true)
      : undefined,
  };
}
