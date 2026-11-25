import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router-dom";
import { DEFAULT_FILTERS, FILTER_PARAMS, parseFilters, serializeFilters, type Filters } from "@/core/filters";
import { OVERVIEW, parseScene, sceneReducer, writeScene, type SceneAction, type SceneState } from "@/core/scene-state";

// False during the prerender and the hydration render, true after: URL state applies only once hydrated, so the
// first client render matches the prerendered HTML (spec §4 and §8).
let hydrated = false;
const listeners = new Set<() => void>();
export function markHydrated() {
  if (hydrated) return;
  hydrated = true;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useHydrated = () => useSyncExternalStore(subscribe, () => hydrated, () => false);

export function useFilters(): [Filters, (f: Filters) => void] {
  const [sp, setSp] = useSearchParams();
  const ready = useHydrated();
  const key = sp.toString();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filters = useMemo(() => (ready ? parseFilters(sp) : DEFAULT_FILTERS), [ready, key]);
  const set = useCallback(
    (f: Filters) =>
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const k of FILTER_PARAMS) next.delete(k);
          serializeFilters(f).forEach((v, k) => next.set(k, v));
          return next;
        },
        { replace: true, preventScrollReset: true },
      ),
    [setSp],
  );
  return [filters, set];
}

export function useScene(): [SceneState, (a: SceneAction) => void] {
  const [sp, setSp] = useSearchParams();
  const ready = useHydrated();
  const key = sp.toString();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const scene = useMemo(() => (ready ? parseScene(sp) : OVERVIEW), [ready, key]);
  // Each selection is its own history entry, so the back button steps back through them (spec §7.2).
  const dispatch = useCallback(
    (a: SceneAction) => setSp((prev) => writeScene(prev, sceneReducer(parseScene(prev), a)), { preventScrollReset: true }),
    [setSp],
  );
  return [scene, dispatch];
}
