// The 3D view (spec §7). Loaded only through ExplorerShell's dynamic import(), into the `scene3d` chunk.
// Stylised: plain boxes from the plan geometry, no textures, no model files. Renders on demand.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { SceneState } from "@/core/scene-state";
import type { BlockDef, Status } from "@/core/types";
import { roomsLabel, statusLabel, floorLabel } from "@/core/format";
import { BLOCKS } from "@/data/geometry";
import type { Explorer3DProps, SceneApi } from "@/lib/scene-contract";
import { APT_BOXES, H, blockRotation, plateFor, roofOf, worldOfApartment, worldOfBlock, type AptBox } from "./layout";

const C = {
  facade: new THREE.Color("#f4f1ea"),
  facadeDim: new THREE.Color("#dfe4ec"),
  glass: new THREE.Color("#50627d"),
  plate: new THREE.Color("#c9d1dc"),
  ground: new THREE.Color("#dde3d8"),
  path: new THREE.Color("#eceae4"),
  tree: new THREE.Color("#7f9a7a"),
  trunk: new THREE.Color("#8a7a68"),
  highlight: new THREE.Color("#1a2c49"),
  status: { liber: new THREE.Color("#4ade80"), rezervat: new THREE.Color("#fbbf24"), vandut: new THREE.Color("#a1a1aa") } as Record<Status, THREE.Color>,
};

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const noRaycast = () => null;

type Look = { color: THREE.Color; opacity: number; pickable: boolean; glass: boolean };

const sameLook = (a: Look, b: Look) => a.color === b.color && a.opacity === b.opacity && a.pickable === b.pickable && a.glass === b.glass;
// The scene re-renders on every hover and label move; only apartments whose look changed redraw.
function sameApartment(a: ApartmentProps, b: ApartmentProps) {
  return a.box === b.box && a.selected === b.selected && a.hovered === b.hovered && a.onPick === b.onPick && a.onHover === b.onHover && sameLook(a.look, b.look);
}

function lookFor(box: AptBox, s: SceneState, matched: boolean, hovered: boolean): Look {
  const a = box.apt;
  if (!s.block) {
    // Overview: façades; apartments that don't match the filters turn pale.
    return { color: matched ? C.facade : C.facadeDim, opacity: matched ? 1 : 0.55, pickable: true, glass: matched || hovered };
  }
  if (a.block !== s.block) return { color: C.facadeDim, opacity: 0.22, pickable: true, glass: false };
  if (s.floor !== null && a.floor > s.floor) return { color: C.facadeDim, opacity: 0.1, pickable: false, glass: false };
  const onFloor = s.floor === null || a.floor === s.floor;
  if (!matched) return { color: C.facadeDim, opacity: onFloor ? 0.45 : 0.3, pickable: true, glass: false };
  return { color: C.status[a.status], opacity: onFloor ? 1 : 0.55, pickable: true, glass: false };
}

type ApartmentProps = { box: AptBox; look: Look; selected: boolean; hovered: boolean; onPick: (b: AptBox) => void; onHover: (b: AptBox | null, e?: ThreeEvent<PointerEvent>) => void };

const Apartment = memo(function Apartment({ box, look, selected, hovered, onPick, onHover }: ApartmentProps) {
  const h = H - 0.3;
  const glassZ = box.facade === "front" ? -box.d / 2 - 0.04 : box.d / 2 + 0.04;
  const emissive = selected ? C.highlight : hovered ? new THREE.Color("#2c4a78") : new THREE.Color("#000000");
  return (
    <group position={[box.cx, box.y + h / 2 + 0.15, box.cz]}>
      <mesh
        geometry={unitBox}
        scale={[box.w - 0.16, h, box.d - 0.16]}
        // Always pass a function: R3F skips `undefined`, so a mesh once made unpickable would stay that way.
        raycast={look.pickable ? THREE.Mesh.prototype.raycast : noRaycast}
        onClick={(e) => {
          if (e.delta > 6) return; // a drag, not a click
          e.stopPropagation();
          onPick(box);
          // A tap has no "pointer out", so the tooltip would stay up on touch screens.
          if ((e.nativeEvent as PointerEvent).pointerType !== "mouse") onHover(null);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(box, e);
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          onHover(box, e);
        }}
        onPointerOut={() => onHover(null)}
      >
        <meshStandardMaterial
          color={look.color}
          transparent={look.opacity < 1}
          opacity={look.opacity}
          depthWrite={look.opacity >= 1}
          emissive={emissive}
          emissiveIntensity={selected ? 0.55 : hovered ? 0.25 : 0}
          roughness={0.9}
        />
      </mesh>
      {look.glass && (
        <mesh geometry={unitBox} position={[0, 0.1, glassZ]} scale={[(box.w - 0.16) * 0.7, h * 0.5, 0.06]} raycast={noRaycast}>
          <meshStandardMaterial color={C.glass} roughness={0.35} metalness={0.1} />
        </mesh>
      )}
    </group>
  );
}, sameApartment);

function Block({ block, state }: { block: BlockDef; state: SceneState }) {
  const dim = state.block !== null && state.block !== block.id;
  const plates = useMemo(() => Array.from({ length: block.levels }, (_, f) => ({ f, ...plateFor(block, f) })), [block]);
  return (
    <>
      {plates.map((p) => {
        const above = state.block === block.id && state.floor !== null && p.f > state.floor;
        const opacity = dim ? 0.2 : above ? 0.06 : 1;
        return (
          <mesh key={p.f} geometry={unitBox} position={[p.cx, p.f * H + H / 2, p.cz]} scale={[p.w - 1.2, H - 0.02, p.d - 1.2]} raycast={noRaycast}>
            <meshStandardMaterial color={C.plate} transparent={opacity < 1} opacity={opacity} depthWrite={opacity >= 1} roughness={1} />
          </mesh>
        );
      })}
      {/* Roof slab and a slab under each penthouse terrace. */}
      <mesh geometry={unitBox} position={[0, block.levels * H + 0.1, plateFor(block, block.levels - 1).cz]} scale={[block.width, 0.2, plateFor(block, block.levels - 1).d]} raycast={noRaycast}>
        <meshStandardMaterial color={C.plate} transparent={dim} opacity={dim ? 0.2 : 1} />
      </mesh>
      <mesh geometry={unitBox} position={[0, (block.levels - 1) * H + 0.08, 0]} scale={[block.width, 0.16, block.depth]} raycast={noRaycast}>
        <meshStandardMaterial color={C.plate} transparent={dim} opacity={dim ? 0.2 : 1} />
      </mesh>
    </>
  );
}

/** Deterministic trees around and between the blocks. */
const TREES = (() => {
  const out: [number, number, number][] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const ang = rnd() * Math.PI * 2;
    const r = 42 + rnd() * 30;
    const x = Math.cos(ang) * r * 1.25;
    const z = Math.sin(ang) * r * 0.85 + 4;
    out.push([x, z, 0.8 + rnd() * 0.6]);
  }
  for (const [x, z] of [[-17, 18], [17, 18], [-17, 30], [17, 30], [0, 22], [-8, 32], [8, 32]]) out.push([x, z, 1]);
  return out;
})();

function Ground() {
  const crown = useRef<THREE.InstancedMesh>(null);
  const trunk = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Matrix4();
    TREES.forEach(([x, z, s], i) => {
      m.compose(new THREE.Vector3(x, 2.6 * s + 1.2, z), new THREE.Quaternion(), new THREE.Vector3(2.2 * s, 3.2 * s, 2.2 * s));
      crown.current?.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, 0.8 * s, z), new THREE.Quaternion(), new THREE.Vector3(0.35, 1.6 * s, 0.35));
      trunk.current?.setMatrixAt(i, m);
    });
    if (crown.current) crown.current.instanceMatrix.needsUpdate = true;
    if (trunk.current) trunk.current.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 4]} raycast={noRaycast}>
        <circleGeometry args={[420, 64]} />
        <meshStandardMaterial color={C.ground} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 18]} raycast={noRaycast}>
        <planeGeometry args={[96, 7]} />
        <meshStandardMaterial color={C.path} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 40]} raycast={noRaycast}>
        <planeGeometry args={[7, 38]} />
        <meshStandardMaterial color={C.path} roughness={1} />
      </mesh>
      <instancedMesh ref={crown} args={[undefined, undefined, TREES.length]} raycast={noRaycast}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color={C.tree} roughness={1} />
      </instancedMesh>
      <instancedMesh ref={trunk} args={[undefined, undefined, TREES.length]} raycast={noRaycast}>
        <cylinderGeometry args={[0.5, 0.5, 1, 6]} />
        <meshStandardMaterial color={C.trunk} roughness={1} />
      </instancedMesh>
    </group>
  );
}

const HOME_DIR = new THREE.Vector3(0.55, 0.62, 0.85).normalize();
const MIN_DIST = 22;
const MAX_DIST = 175;

function goalFor(s: SceneState, aspect = 1.6): { target: THREE.Vector3; dist: number } {
  // Framed for a 16:10 canvas; a narrower one (phones use 4:3) needs the camera further back to fit the same width.
  const k = Math.max(1, 1.6 / aspect);
  const g = baseGoal(s);
  return { target: g.target, dist: g.dist * k };
}

function baseGoal(s: SceneState): { target: THREE.Vector3; dist: number } {
  if (s.apartment) return { target: worldOfApartment(s.apartment) ?? new THREE.Vector3(), dist: 60 };
  const b = BLOCKS.find((x) => x.id === s.block);
  if (b && s.floor !== null) return { target: worldOfBlock(b, s.floor), dist: 70 };
  if (b) return { target: worldOfBlock(b), dist: 45 + Math.max(b.width, b.levels * H) * 2 };
  return { target: new THREE.Vector3(0, 6, 4), dist: 128 };
}

/** Camera, controls, eased moves between states, the API and the label projection. */
function Rig({ state, reducedMotion, onApi, onReady, labelAnchors, onLabels }: { state: SceneState; reducedMotion: boolean; onApi: (api: SceneApi) => void; onReady: () => void; labelAnchors: { key: string; pos: THREE.Vector3 }[]; onLabels: (pos: Record<string, { x: number; y: number; visible: boolean }>) => void }) {
  const { camera, gl, invalidate, size } = useThree();
  const controls = useMemo(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enablePan = false;
    c.minDistance = MIN_DIST;
    c.maxDistance = MAX_DIST;
    c.minPolarAngle = 0.25;
    c.maxPolarAngle = 1.35;
    c.rotateSpeed = 0.6;
    c.zoomSpeed = 0.8;
    return c;
  }, [camera, gl]);
  const goal = useRef<{ target: THREE.Vector3; pos: THREE.Vector3 } | null>(null);

  const setGoal = (target: THREE.Vector3, dist: number, dir?: THREE.Vector3) => {
    const d = (dir ?? camera.position.clone().sub(controls.target)).clone().normalize();
    const clamped = Math.min(MAX_DIST, Math.max(MIN_DIST, dist));
    const pos = target.clone().add(d.multiplyScalar(clamped));
    if (reducedMotion) {
      controls.target.copy(target);
      camera.position.copy(pos);
      controls.update();
      goal.current = null;
    } else goal.current = { target: target.clone(), pos };
    invalidate();
  };

  // First frame: the home view, then tell the shell the scene is ready.
  useEffect(() => {
    // Reconnect each time: StrictMode (dev) runs this effect twice, and dispose() below disconnects the controls.
    controls.connect(gl.domElement);
    const { target, dist } = goalFor(state, size.width / Math.max(1, size.height));
    controls.target.copy(target);
    camera.position.copy(target.clone().add(HOME_DIR.clone().multiplyScalar(dist)));
    controls.update();
    const onChange = () => invalidate();
    const onStart = () => (goal.current = null);
    controls.addEventListener("change", onChange);
    controls.addEventListener("start", onStart);
    // A plain mouse wheel scrolls the page; only Ctrl/⌘ + wheel (and trackpad pinch, which sends ctrlKey) zooms.
    // Captured before OrbitControls sees it, so the page never gets stuck on the canvas.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation();
    };
    gl.domElement.addEventListener("wheel", onWheel, { capture: true });
    invalidate();
    let raf2 = 0;
    const raf = requestAnimationFrame(() => (raf2 = requestAnimationFrame(onReady)));
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(raf2);
      controls.removeEventListener("change", onChange);
      controls.removeEventListener("start", onStart);
      gl.domElement.removeEventListener("wheel", onWheel, { capture: true });
      controls.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls]);

  // Each change of selection moves the camera, keeping the current viewing direction.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const { target, dist } = goalFor(state, size.width / Math.max(1, size.height));
    setGoal(target, dist);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.block, state.floor, state.apartment]);

  useEffect(() => {
    onApi({
      rotate(deg) {
        const offset = camera.position.clone().sub(controls.target);
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), (-deg * Math.PI) / 180);
        setGoal(controls.target.clone(), offset.length(), offset);
      },
      zoom(factor) {
        const offset = camera.position.clone().sub(controls.target);
        setGoal(controls.target.clone(), offset.length() * factor, offset);
      },
      resetView() {
        const { target, dist } = goalFor(state, size.width / Math.max(1, size.height));
        setGoal(target, dist, HOME_DIR);
      },
      screenPoint(id) {
        const block = BLOCKS.find((b) => b.id === id);
        const p = block ? worldOfBlock(block) : worldOfApartment(id);
        if (!p) return null;
        const v = p.clone().project(camera);
        if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
        const r = gl.domElement.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, size]);

  const last = useRef("");
  useFrame((_, dt) => {
    const g = goal.current;
    if (g) {
      const k = 1 - Math.exp(-dt * 5);
      controls.target.lerp(g.target, k);
      camera.position.lerp(g.pos, k);
      controls.update();
      if (camera.position.distanceTo(g.pos) < 0.05 && controls.target.distanceTo(g.target) < 0.05) goal.current = null;
      invalidate();
    }
    // Project the HTML labels; only report when something moved.
    const out: Record<string, { x: number; y: number; visible: boolean }> = {};
    for (const a of labelAnchors) {
      const v = a.pos.clone().project(camera);
      out[a.key] = { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height, visible: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 };
    }
    const sig = JSON.stringify(out);
    if (sig !== last.current) {
      last.current = sig;
      onLabels(out);
    }
  });
  return null;
}

export default function Explorer3D({ state, dispatch, matches, reducedMotion, onReady, onError, onApi, label }: Explorer3DProps) {
  const [hover, setHover] = useState<{ box: AptBox; x: number; y: number } | null>(null);
  const [labels, setLabels] = useState<Record<string, { x: number; y: number; visible: boolean }>>({});
  const wrap = useRef<HTMLDivElement>(null);

  const anchors = useMemo(() => {
    if (!state.block) return BLOCKS.map((b) => ({ key: `block:${b.id}`, pos: roofOf(b) }));
    const b = BLOCKS.find((x) => x.id === state.block)!;
    // Floor labels beside the block's front-left corner.
    const corner = new THREE.Vector3(-b.width / 2 - 2.5, 0, -b.depth / 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), blockRotation(b));
    return Array.from({ length: b.levels }, (_, f) => ({ key: `floor:${f}`, pos: new THREE.Vector3(b.center[0] + corner.x, f * H + H / 2, b.center[1] + corner.z) }));
  }, [state.block]);

  const blockCount = (id: string) => APT_BOXES.filter((b) => b.apt.block === id && matches.has(b.apt.id)).length;

  // Stable callbacks (they read the latest state from a ref), so the memoised apartments don't all redraw.
  const latest = useRef({ state, dispatch });
  latest.current = { state, dispatch };
  const pick = useCallback((box: AptBox) => {
    const { state: s, dispatch: d } = latest.current;
    const a = box.apt;
    if (!s.block || s.block !== a.block) return d({ type: "block", block: a.block });
    if (s.floor === null || s.floor !== a.floor) return d({ type: "floor", floor: a.floor });
    d({ type: "apartment", id: a.id });
  }, []);

  const onHover = useCallback((box: AptBox | null, e?: ThreeEvent<PointerEvent>) => {
    if (!box || !e || !wrap.current) return setHover(null);
    const r = wrap.current.getBoundingClientRect();
    setHover({ box, x: e.nativeEvent.clientX - r.left, y: e.nativeEvent.clientY - r.top });
  }, []);

  const tip = (() => {
    if (!hover) return null;
    const a = hover.box.apt;
    if (!state.block || state.block !== a.block) return `Bloc ${a.block} · ${blockCount(a.block)} potrivite`;
    if (state.floor === null || state.floor !== a.floor) return `Etaj ${floorLabel(a.floor)}`;
    return `${a.id} · ${roomsLabel(a.rooms)} · ${statusLabel(a.status)}`;
  })();

  return (
    <div ref={wrap} className="absolute inset-0" role="img" aria-label={label} data-scene-ready-target>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ fov: 32, near: 1, far: 800, position: [80, 70, 100] }}
        gl={{ antialias: true, powerPreference: "low-power", preserveDrawingBuffer: true }}
        style={{ touchAction: "none", cursor: hover ? "pointer" : "grab" }}
        onCreated={({ gl }) => {
          gl.setClearColor("#e9edf3");
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            onError();
          });
        }}
        onPointerMissed={() => setHover(null)}
      >
        <fog attach="fog" args={["#e9edf3", 170, 330]} />
        <hemisphereLight args={["#ffffff", "#c9d3e0", 1.5]} />
        <directionalLight position={[60, 110, 50]} intensity={1.7} />
        <directionalLight position={[-70, 40, -60]} intensity={0.45} />
        <Ground />
        {BLOCKS.map((b) => (
          <group key={b.id} position={[b.center[0], 0, b.center[1]]} rotation={[0, blockRotation(b), 0]}>
            <Block block={b} state={state} />
            {APT_BOXES.filter((x) => x.apt.block === b.id).map((box) => {
              const hovered = hover?.box.apt.id === box.apt.id;
              return (
                <Apartment
                  key={box.apt.id}
                  box={box}
                  look={lookFor(box, state, matches.has(box.apt.id), hovered)}
                  selected={state.apartment === box.apt.id}
                  hovered={hovered}
                  onPick={pick}
                  onHover={onHover}
                />
              );
            })}
          </group>
        ))}
        <Rig state={state} reducedMotion={reducedMotion} onApi={onApi} onReady={() => {
          wrap.current?.setAttribute("data-scene-ready", "true");
          onReady();
        }} labelAnchors={anchors} onLabels={setLabels} />
      </Canvas>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {anchors.map((a) => {
          const l = labels[a.key];
          if (!l?.visible) return null;
          const [kind, id] = a.key.split(":");
          const text = kind === "block" ? `Bloc ${id} · ${blockCount(id)} potrivite` : floorLabel(Number(id));
          const active = kind === "floor" && state.floor === Number(id);
          return (
            <span
              key={a.key}
              className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-sm sm:px-2.5 sm:py-1 sm:text-xs ${active ? "bg-ink-800 text-white" : "bg-white/95 text-ink-900"}`}
              style={{ left: l.x, top: l.y }}
            >
              {text}
            </span>
          );
        })}
        <span className="absolute bottom-2 left-3 hidden rounded-full bg-white/85 px-2.5 py-1 text-xs text-ink-800 [@media(pointer:fine)]:inline">
          Trage ca să rotești · Ctrl + rotiță pentru zoom
        </span>
        {hover && tip && (
          <span className="absolute -translate-x-1/2 -translate-y-[140%] whitespace-nowrap rounded-md bg-ink-900 px-2 py-1 text-xs font-medium text-white" style={{ left: hover.x, top: hover.y }}>
            {tip}
          </span>
        )}
      </div>
    </div>
  );
}
