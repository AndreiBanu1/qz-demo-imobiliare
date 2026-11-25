// The explorer (spec §7): the overview picture, the buttons that drive the selection, the floor plan and the
// apartment card, and the lazily loaded 3D view. Everything here works without the 3D: the buttons and the plan
// are the 2D path (spec §7.5). The 3D chunk is reached only through the dynamic import() below.
import { Component, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { countLabel, floorLabel, floorName, formatArea, roomsLabel, statusLabel } from "@/core/format";
import type { BlockId } from "@/core/types";
import { BLOCKS } from "@/data/geometry";
import { apartmentById, apartments, apartmentsOn, floorsOf } from "@/data/inventory";
import { useHydrated, useScene } from "@/hooks/use-url-state";
import { hasWebGL, prefersReducedMotion, shouldAutoLoad, whenIdle } from "@/lib/webgl";
import type { Explorer3DProps, SceneApi } from "@/lib/scene-contract";
import { site } from "@/config/site";
import { blockPath } from "@/config/pages";
import { copy } from "@/copy";
import { FloorPlanSvg } from "./plans";
import { ApartmentCard } from "./apartment-card";
import { Legend } from "./status";

type Mode = "poster" | "loading" | "ready" | "failed";

declare global {
  interface Window {
    __scene?: { api: SceneApi | null; state: unknown; mode: Mode; matches: string[] };
  }
}

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** Any error inside the 3D view (a context that can't be created, a three.js throw) falls back to the picture. */
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error(error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const CANVAS_LABEL =
  "Model 3D al ansamblului Dealul Teilor, cu blocurile A, B și C. Folosește butoanele de sub model sau lista de apartamente pentru aceleași informații.";

export default function ExplorerShell({ matches }: { matches: Set<string> }) {
  const hydrated = useHydrated();
  const [state, dispatch] = useScene();
  const [mode, setMode] = useState<Mode>("poster");
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [Scene, setScene] = useState<ComponentType<Explorer3DProps> | null>(null);
  const api = useRef<SceneApi | null>(null);
  const reducedMotion = useMemo(() => (hydrated ? prefersReducedMotion() : false), [hydrated]);
  // A ref, not state: the idle callback holds the first render's load(), so a state check would be stale.
  const started = useRef(false);
  // After a click on „Vezi modelul 3D”, keep keyboard focus nearby while the button is replaced.
  const focusAfterLoad = useRef(false);
  const stage = useRef<HTMLDivElement>(null);
  const overviewBtn = useRef<HTMLButtonElement>(null);

  const load = () => {
    if (started.current) return;
    started.current = true;
    // Probing WebGL creates a GPU context, which can block a slow phone for a second, so it happens only here:
    // when the browser is idle (desktop) or when the visitor asks for the model.
    const ok = hasWebGL();
    setWebgl(ok);
    if (!ok) {
      setMode("failed");
      return;
    }
    setMode("loading");
    import("@/three/scene3d")
      .then((m) => setScene(() => m.default))
      .catch((e) => {
        console.error(e);
        setMode("failed");
      });
  };

  useEffect(() => {
    if (!hydrated) return;
    // The media query is cheap; the WebGL probe waits for load() (spec §7.6).
    if (shouldAutoLoad((q) => window.matchMedia(q).matches, true)) return whenIdle(load);
     
  }, [hydrated]);

  useEffect(() => {
    if (!site.sceneHook) return;
    window.__scene = { api: api.current, state, mode, matches: [...matches] };
  }, [state, mode, matches]);

  // Move focus when the element that had it goes away: the load button (to the controls or the fallback line).
  useEffect(() => {
    if (!focusAfterLoad.current) return;
    if (mode === "ready") stage.current?.querySelector<HTMLElement>('[role="group"] button')?.focus();
    else if (mode === "failed") stage.current?.querySelector<HTMLElement>("[data-fallback]")?.focus();
    else if (mode === "loading") stage.current?.querySelector<HTMLElement>("[data-loading]")?.focus();
    if (mode === "ready" || mode === "failed") focusAfterLoad.current = false;
  }, [mode]);

  const count = (pred: (id: string) => boolean) => apartments.filter((a) => pred(a.id) && matches.has(a.id)).length;
  const selected = state.apartment ? apartmentById(state.apartment) : undefined;

  const describe = () => {
    if (selected) return `Apartament ${selected.id}, ${roomsLabel(selected.rooms).toLowerCase()}, ${formatArea(selected.usableArea)}, ${statusLabel(selected.status).toLowerCase()}.`;
    if (state.block && state.floor !== null) {
      const on = apartmentsOn(state.block, state.floor);
      return `Bloc ${state.block}, ${floorName(state.floor)}: ${countLabel(on.filter((a) => matches.has(a.id)).length, "apartament potrivit", "apartamente potrivite")} din ${on.length}.`;
    }
    if (state.block) {
      const total = apartments.filter((a) => a.block === state.block).length;
      return `Bloc ${state.block}: ${countLabel(count((id) => id.startsWith(`${state.block}-`)), "apartament potrivit", "apartamente potrivite")} din ${total}.`;
    }
    return `Ansamblul ${site.project}: ${countLabel(matches.size, "apartament potrivit", "apartamente potrivite")} în trei blocuri.`;
  };
  // Announced only when the selection changes; filter changes are already announced by the results count.
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    if (hydrated) setAnnouncement(describe());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, state.block, state.floor, state.apartment]);

  const show3d = mode === "ready";
  const sceneReady = () => {
    setMode("ready");
  };

  return (
    <section aria-labelledby="explorer-title" className="space-y-4">
      <h2 id="explorer-title" className="sr-only">
        Explorează ansamblul
      </h2>
      <div ref={stage} className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-ink-100 bg-[#e9edf3] sm:aspect-[16/10]" data-mode={mode}>
        <picture>
          <source type="image/webp" srcSet="/model/ansamblu-800.webp 800w, /model/ansamblu-1600.webp 1600w" sizes="(min-width: 1024px) 60vw, 100vw" />
          <img
            src="/model/ansamblu-800.webp"
            alt="Vedere de ansamblu a celor trei blocuri, A, B și C"
            width={1600}
            height={1000}
            fetchPriority="high"
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${show3d ? "opacity-0" : "opacity-100"}`}
          />
        </picture>
        {Scene && (
          <div className={`absolute inset-0 transition-opacity duration-500 ${show3d ? "opacity-100" : "opacity-0"}`}>
            <SceneBoundary onError={() => setMode("failed")}>
            <Scene
              state={state}
              dispatch={dispatch}
              matches={matches}
              reducedMotion={reducedMotion}
              onReady={sceneReady}
              onError={() => setMode("failed")}
              onApi={(a) => {
                api.current = a;
                if (site.sceneHook && window.__scene) window.__scene.api = a;
              }}
              label={CANVAS_LABEL}
            />
            </SceneBoundary>
          </div>
        )}
        {!show3d && (
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 bg-gradient-to-t from-ink-900/70 to-transparent p-3 pt-10">
            {mode === "failed" || webgl === false ? (
              <p className="rounded-lg bg-white/95 px-3 py-2 text-sm text-ink-900" role="status" tabIndex={-1} data-fallback>
                {copy.fallback3d}{" "}
                <Link to="/apartamente" className="link">
                  Lista apartamentelor
                </Link>{" "}
                ·{" "}
                <Link to={blockPath("A")} className="link">
                  Planurile etajelor
                </Link>
              </p>
            ) : mode === "loading" ? (
              <p className="rounded-full bg-white/95 px-4 py-2 text-sm font-medium text-ink-900" role="status" tabIndex={-1} data-loading>
                {copy.loading3d}
              </p>
            ) : (
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  focusAfterLoad.current = true;
                  load();
                }}
              >
                {copy.load3d}
              </button>
            )}
          </div>
        )}
        {show3d && (
          <div className="absolute bottom-2 right-2 flex flex-row gap-1.5 sm:bottom-auto sm:right-3 sm:top-3 sm:flex-col" role="group" aria-label="Controale model">
            <button type="button" className="chip h-11 w-11 bg-white/95 p-0" aria-label="Rotește la stânga" onClick={() => api.current?.rotate(-30)}>
              <Icon d="M4 4v6h6M4.5 15a8 8 0 1 0 1.9-8.3L4 10" />
            </button>
            <button type="button" className="chip h-11 w-11 bg-white/95 p-0" aria-label="Rotește la dreapta" onClick={() => api.current?.rotate(30)}>
              <Icon d="M20 4v6h-6M19.5 15a8 8 0 1 1-1.9-8.3L20 10" />
            </button>
            <button type="button" className="chip h-11 w-11 bg-white/95 p-0" aria-label="Apropie" onClick={() => api.current?.zoom(0.8)}>
              <Icon d="M12 5v14M5 12h14" />
            </button>
            <button type="button" className="chip h-11 w-11 bg-white/95 p-0" aria-label="Depărtează" onClick={() => api.current?.zoom(1.25)}>
              <Icon d="M5 12h14" />
            </button>
            <button type="button" className="chip h-11 w-11 bg-white/95 p-0" aria-label="Vederea inițială" onClick={() => api.current?.resetView()}>
              <Icon d="M4 11 12 4l8 7M6 10v10h12V10" />
            </button>
          </div>
        )}
      </div>

      <p className="sr-only" aria-live="polite" data-testid="scene-live">
        {hydrated ? announcement : ""}
      </p>

      <div role="group" aria-label="Alege blocul" className="flex flex-wrap items-center gap-2">
        <button ref={overviewBtn} type="button" className="chip" aria-pressed={state.block === null} onClick={() => dispatch({ type: "reset" })}>
          Ansamblu
        </button>
        {BLOCKS.map((b) => (
          <button key={b.id} type="button" className="chip" aria-pressed={state.block === b.id} onClick={() => dispatch({ type: "block", block: b.id as BlockId })}>
            Bloc {b.id}
            <span className="ml-1.5 text-xs opacity-80">· {count((id) => id.startsWith(`${b.id}-`))} potrivite</span>
          </button>
        ))}
        <Link to="/apartamente" className="link ml-auto py-2 text-sm">
          Listă 2D
        </Link>
      </div>

      {state.block && (
        <div role="group" aria-label={`Etajele blocului ${state.block}`} className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-sm font-semibold">Etaj</span>
          {floorsOf(state.block).map((f) => (
            <button
              key={f}
              type="button"
              className="chip min-w-11 px-0"
              aria-pressed={state.floor === f}
              aria-label={`Etaj ${floorLabel(f)}, ${countLabel(apartmentsOn(state.block!, f).filter((a) => matches.has(a.id)).length, "potrivit", "potrivite")}`}
              onClick={() => dispatch({ type: "floor", floor: f })}
            >
              {floorLabel(f)}
            </button>
          ))}
          <button
            type="button"
            className="link ml-2 py-2 text-sm"
            onClick={() => {
              const toOverview = state.floor === null;
              dispatch({ type: "back" });
              // Going back to the overview removes this row, button included: keep focus on the block row.
              if (toOverview) requestAnimationFrame(() => overviewBtn.current?.focus());
            }}
          >
            Înapoi
          </button>
        </div>
      )}

      {state.block && state.floor !== null && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
          <div className="card p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold">
                Bloc {state.block}, {floorName(state.floor)}
              </h3>
              <Legend />
            </div>
            <FloorPlanSvg block={state.block} floor={state.floor} matches={matches} highlight={state.apartment} onPick={(id) => dispatch({ type: "apartment", id })} />
          </div>
          {selected ? (
            <ApartmentCard a={selected} />
          ) : (
            <p className="card p-4 text-sm text-ink-800">Alege un apartament pe plan ca să-i vezi detaliile.</p>
          )}
        </div>
      )}
    </section>
  );
}
