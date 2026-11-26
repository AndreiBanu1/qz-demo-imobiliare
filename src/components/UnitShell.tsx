// The penthouse's 3D view on its page: loaded lazily from the shared `scene3d` chunk: on wide screens with a mouse
// once the section is near the viewport, and on „Vezi penthouse-ul în 3D” elsewhere (spec §7.6). The 2D plan and the room table above stay the
// accessible version of the same information.
import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import type { Apartment } from "@/core/types";
import { roomsLabel } from "@/core/format";
import { useHydrated } from "@/hooks/use-url-state";
import { hasWebGL, prefersReducedMotion, shouldAutoLoad, whenIdle } from "@/lib/webgl";
import type { UnitView3DProps } from "@/lib/scene-contract";
import { SceneBoundary } from "./SceneBoundary";

type Mode = "idle" | "loading" | "ready" | "failed";

export default function UnitShell({ a }: { a: Apartment }) {
  const hydrated = useHydrated();
  const [mode, setMode] = useState<Mode>("idle");
  const [View, setView] = useState<ComponentType<UnitView3DProps> | null>(null);
  const started = useRef(false);
  const focusAfter = useRef(false);
  const stage = useRef<HTMLDivElement>(null);
  const reducedMotion = useMemo(() => (hydrated ? prefersReducedMotion() : false), [hydrated]);

  const load = () => {
    if (started.current) return;
    started.current = true;
    if (!hasWebGL()) {
      setMode("failed");
      return;
    }
    setMode("loading");
    import("@/three/scene3d")
      .then((m) => setView(() => m.UnitView3D))
      .catch((e) => {
        console.error(e);
        setMode("failed");
      });
  };

  // On wide screens with a mouse, load once the box is partly on screen (it sits below the plan), then
  // when the browser is idle. Visitors who never scroll to it never download it.
  useEffect(() => {
    if (!hydrated || !stage.current) return;
    if (!shouldAutoLoad((q) => window.matchMedia(q).matches, true)) return;
    let cancelIdle: (() => void) | undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        cancelIdle = whenIdle(load);
      },
      // A third of the box on screen: the visitor has really scrolled to it.
      { threshold: 0.3 },
    );
    io.observe(stage.current);
    return () => {
      io.disconnect();
      cancelIdle?.();
    };
  }, [hydrated]);

  // Keep keyboard focus nearby when the button that had it goes away.
  useEffect(() => {
    if (!focusAfter.current) return;
    stage.current?.querySelector<HTMLElement>(mode === "failed" ? "[data-fallback]" : "[data-status]")?.focus();
    if (mode === "ready" || mode === "failed") focusAfter.current = false;
  }, [mode]);

  return (
    <div ref={stage} className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-ink-100 bg-[#ece8e0] sm:aspect-[16/10]" data-mode={mode}>
      {View && (
        <div className={`absolute inset-0 transition-opacity duration-500 ${mode === "ready" ? "opacity-100" : "opacity-0"}`}>
          <SceneBoundary onError={() => setMode("failed")}>
            <View
              apartmentId={a.id}
              reducedMotion={reducedMotion}
              onReady={() => setMode("ready")}
              onError={() => setMode("failed")}
              label={`Model 3D al penthouse-ului ${a.id} (${roomsLabel(a.rooms).toLowerCase()}), cu camerele, mobilierul și terasa. Planul și tabelul camerelor de mai sus conțin aceleași informații.`}
            />
          </SceneBoundary>
        </div>
      )}
      {mode !== "ready" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
          {mode === "failed" ? (
            <p className="max-w-md rounded-lg bg-white/95 px-4 py-3 text-sm text-ink-900" role="status" tabIndex={-1} data-fallback>
              Vederea 3D nu poate fi afișată pe acest dispozitiv. Planul și tabelul camerelor de mai sus arată același penthouse.
            </p>
          ) : mode === "loading" ? (
            <p className="rounded-full bg-white/95 px-4 py-2 text-sm font-medium text-ink-900" role="status" tabIndex={-1} data-status>
              Se încarcă penthouse-ul în 3D…
            </p>
          ) : (
            <>
              <p className="max-w-md text-ink-800">Intră în penthouse: camerele, mobilierul și terasa, într-un model pe care îl poți roti.</p>
              <button
                type="button"
                className="btn-primary"
                disabled={!hydrated}
                onClick={() => {
                  focusAfter.current = true;
                  load();
                }}
              >
                Vezi penthouse-ul în 3D
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
