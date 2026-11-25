// When the 3D code loads (spec §7.6). Pure, so it can be unit-tested with a fake matchMedia.

export const AUTO_LOAD_QUERY = "(min-width: 1024px) and (pointer: fine)";

export const shouldAutoLoad = (matches: (query: string) => boolean, webgl: boolean): boolean => webgl && matches(AUTO_LOAD_QUERY);

export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    // Give the probe's context back at once: browsers allow only a few live WebGL contexts.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** requestIdleCallback where it exists (not in Safari), a short timeout otherwise. */
export function whenIdle(fn: () => void): () => void {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
  if (w.requestIdleCallback) {
    const id = w.requestIdleCallback(fn, { timeout: 2500 });
    return () => w.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(fn, 300);
  return () => window.clearTimeout(id);
}
