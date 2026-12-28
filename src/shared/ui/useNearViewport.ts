import { useEffect, useRef, useState } from "react";
import { Platform, type View } from "react-native";

const pending = new WeakMap<Element, () => void>();
let observer: IntersectionObserver | undefined;
let phone: MediaQueryList | undefined;

function observeOnce(element: Element, reveal: () => void) {
  // ScrollView clips descendants, so expand nested scrollports too when supported.
  const options = { rootMargin: "300px 0px", scrollMargin: "300px 0px" };
  observer ??= new IntersectionObserver((entries, current) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      current.unobserve(target);
      pending.get(target)?.();
      pending.delete(target);
    }
  }, options);
  pending.set(element, reveal);
  observer.observe(element);
  return () => {
    observer?.unobserve(element);
    pending.delete(element);
  };
}

/** Mount once near a phone viewport. Keep state and scroll geometry on return. */
export function useNearViewport() {
  const ref = useRef<View>(null);
  // Web SSR and the first hydration render must reserve the same empty box.
  const [ready, setReady] = useState(Platform.OS !== "web");

  useEffect(() => {
    if (ready) return;
    if (
      typeof IntersectionObserver !== "function" ||
      typeof globalThis.matchMedia !== "function" ||
      !(phone ??= globalThis.matchMedia("(max-width: 639px)")).matches ||
      !ref.current
    ) {
      setReady(true);
      return;
    }
    // React Native Web exposes its host node via the View ref.
    return observeOnce(ref.current as unknown as Element, () => setReady(true));
  }, [ready]);

  return { ref, ready };
}
