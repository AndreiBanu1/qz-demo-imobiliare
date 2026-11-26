// The penthouse in 3D (the premium view on a penthouse's page). Loaded through the same lazy `scene3d` chunk as the
// explorer. A turnable dollhouse with room labels; it turns slowly on its own until touched (not with reduced motion).
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { apartmentById } from "@/data/inventory";
import type { UnitView3DProps } from "@/lib/scene-contract";
import { buildUnit, type UnitKind } from "./unit-model";

const MATERIAL: Record<UnitKind, { color: string; roughness: number; metalness?: number; alpha?: number }> = {
  oak: { color: "#c49a6c", roughness: 0.75 },
  tile: { color: "#d9d6cf", roughness: 0.5 },
  deck: { color: "#9b6f4b", roughness: 0.85 },
  wall: { color: "#f3ece1", roughness: 0.9 },
  glass: { color: "#b9cfd9", roughness: 0.05, metalness: 0.2, alpha: 0.28 },
  frame: { color: "#4d4036", roughness: 0.5, metalness: 0.35 },
  fabric: { color: "#8f8273", roughness: 1 },
  walnut: { color: "#6e4f37", roughness: 0.7 },
  white: { color: "#f7f5f2", roughness: 0.6 },
  plant: { color: "#6e8c55", roughness: 1 },
  railGlass: { color: "#c9d8de", roughness: 0.05, metalness: 0.2, alpha: 0.3 },
  metal: { color: "#6f5c4a", roughness: 0.45, metalness: 0.55 },
  rug: { color: "#d8c7ae", roughness: 1 },
};

const noRaycast = () => null;
type LabelPos = Record<string, { x: number; y: number; visible: boolean }>;

function Rig({ radius, reducedMotion, onReady, anchors, onLabels }: { radius: number; reducedMotion: boolean; onReady: () => void; anchors: { key: string; pos: THREE.Vector3 }[]; onLabels: (l: LabelPos) => void }) {
  const { camera, gl, scene, invalidate } = useThree();
  const controls = useMemo(() => new OrbitControls(camera, gl.domElement), [camera, gl]);
  const spinning = useRef(!reducedMotion);

  useEffect(() => {
    controls.connect(gl.domElement);
    controls.enablePan = false;
    controls.minDistance = radius * 1.1;
    controls.maxDistance = radius * 4;
    controls.maxPolarAngle = 1.25;
    controls.target.set(0, 0.8, 0);
    // From the terrace side (the plan's front is −z) and above, like walking up to the glass.
    camera.position.set(radius * 1.05, radius * 1.85, -radius * 2.2);
    controls.update();
    controls.autoRotateSpeed = 0.8;
    const onChange = () => invalidate();
    const onStart = () => (spinning.current = false);
    // As on the explorer: the wheel scrolls the page; Ctrl/⌘ + wheel zooms.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation();
    };
    controls.addEventListener("change", onChange);
    controls.addEventListener("start", onStart);
    gl.domElement.addEventListener("wheel", onWheel, { capture: true });
    // A studio environment generated in code, for soft reflections: no image files.
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.45;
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
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls]);

  const last = useRef("");
  useFrame((st, dt) => {
    if (spinning.current) {
      controls.autoRotate = true;
      controls.update(dt);
      invalidate();
    } else controls.autoRotate = false;
    camera.updateMatrixWorld();
    const out: LabelPos = {};
    for (const a of anchors) {
      const v = a.pos.clone().project(camera);
      out[a.key] = { x: ((v.x + 1) / 2) * st.size.width, y: ((1 - v.y) / 2) * st.size.height, visible: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
    }
    const sig = JSON.stringify(out);
    if (sig !== last.current) {
      last.current = sig;
      onLabels(out);
    }
  });
  return null;
}

export default function UnitView3D({ apartmentId, reducedMotion, onReady, onError, label }: UnitView3DProps) {
  const apt = apartmentById(apartmentId)!;
  const model = useMemo(() => buildUnit(apt), [apt]);
  useEffect(() => () => Object.values(model.geometries).forEach((g) => g?.dispose()), [model]);
  const anchors = useMemo(() => model.labels.map((l) => ({ key: l.key, pos: new THREE.Vector3(...l.pos) })), [model]);
  const [labels, setLabels] = useState<LabelPos>({});
  const wrap = useRef<HTMLDivElement>(null);

  return (
    <div ref={wrap} className="absolute inset-0" role="img" aria-label={label}>
      <Canvas
        frameloop="demand"
        shadows={{ enabled: true, type: THREE.PCFShadowMap }}
        dpr={[1, 2]}
        camera={{ fov: 35, near: 0.5, far: 300, position: [20, 20, 20] }}
        gl={{ antialias: true, powerPreference: "low-power", preserveDrawingBuffer: true }}
        style={{ touchAction: "none", cursor: "grab" }}
        onCreated={({ gl }) => {
          gl.setClearColor("#ece8e0");
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            onError();
          });
        }}
      >
        <hemisphereLight args={["#fff2e1", "#c9c2a6", 0.7]} />
        <directionalLight
          position={[-14, 22, 10]}
          intensity={2.6}
          color="#ffe8cc"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
          ref={(l: THREE.DirectionalLight | null) => {
            if (!l) return;
            const r = model.radius + 4;
            Object.assign(l.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 80 });
            l.shadow.camera.updateProjectionMatrix();
          }}
        />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.13, 0]} raycast={noRaycast} receiveShadow>
          <circleGeometry args={[model.radius * 2.2, 48]} />
          <meshStandardMaterial color="#e2dcd0" roughness={1} />
        </mesh>
        {(Object.keys(model.geometries) as UnitKind[]).map((k) => {
          const m = MATERIAL[k];
          return (
            <mesh key={k} geometry={model.geometries[k]} raycast={noRaycast} castShadow={!m.alpha} receiveShadow>
              <meshStandardMaterial color={m.color} roughness={m.roughness} metalness={m.metalness ?? 0} transparent={!!m.alpha} opacity={m.alpha ?? 1} depthWrite={!m.alpha} />
            </mesh>
          );
        })}
        <Rig
          radius={model.radius}
          reducedMotion={reducedMotion}
          onReady={() => {
            wrap.current?.setAttribute("data-unit-ready", "true");
            onReady();
          }}
          anchors={anchors}
          onLabels={setLabels}
        />
      </Canvas>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {model.labels.map((l) => {
          const p = labels[l.key];
          if (!p?.visible) return null;
          return (
            <span key={l.key} className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg bg-white/90 px-2 py-0.5 text-center text-[11px] font-semibold leading-tight text-ink-900 shadow-sm" style={{ left: p.x, top: p.y }}>
              {l.text}
              <span className="block font-normal text-ink-700">{l.area}</span>
            </span>
          );
        })}
        <span className="absolute bottom-2 left-3 hidden rounded-full bg-white/85 px-2.5 py-1 text-xs text-ink-800 [@media(pointer:fine)]:inline">
          Trage ca să rotești · Ctrl + rotiță pentru zoom
        </span>
      </div>
    </div>
  );
}
