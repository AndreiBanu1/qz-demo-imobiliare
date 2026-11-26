// Architectural detail, built in code from the same plan rectangles as everything else (spec §5.2, §7.1): windows
// with frames on every outside wall, balcony doors, balconies and terraces with glass railings, slab lines, the roof
// parapet and plant, and the entrances. Each kind of part is merged into one geometry per floor of a block, so the
// whole project stays at a few hundred draw calls, and each floor can still fade on its own.
import * as THREE from "three";
import { bounds } from "@/core/geometry";
import type { BlockDef } from "@/core/types";
import { floorTemplate } from "@/data/geometry";
import { H } from "./layout";

export type DetailKind = "glass" | "frame" | "railGlass" | "metal" | "slab" | "stone";
export type FloorDetails = Partial<Record<DetailKind, THREE.BufferGeometry>>;

const EPS = 1e-6;
const SILL = 0.9;
const WIN_H = 1.55;
const DOOR_H = 2.45;
const RAIL_H = 1.05;

// Faces of a unit box: normal, then the four corners (as ±1 per axis), counter-clockwise seen from outside.
const FACES: [number[], number[][]][] = [
  [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]],
  [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
  [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]],
  [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
  [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
  [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
];

/** Appends box vertices straight into plain arrays: thousands of boxes per scene, so no BoxGeometry objects and no
 * merge step (building those took about half a second of main-thread time on a desktop). */
class Parts {
  private pos: Partial<Record<DetailKind, number[]>> = {};
  private nrm: Partial<Record<DetailKind, number[]>> = {};
  constructor(private block: BlockDef) {}
  /** A box in plan metres: x along the width, y towards the back, z up; centred on (x, y, z). */
  box(kind: DetailKind, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    const p = (this.pos[kind] ??= []);
    const n = (this.nrm[kind] ??= []);
    // World-of-group axes: X = x − width/2, Y = z (up), Z = y − depth/2.
    const cx = x - this.block.width / 2;
    const cy = z;
    const cz = y - this.block.depth / 2;
    const hx = sx / 2;
    const hy = sz / 2;
    const hz = sy / 2;
    for (const [normal, corners] of FACES) {
      const v = corners.map(([a, b, c]) => [cx + a * hx, cy + b * hy, cz + c * hz]);
      // Two triangles per face, non-indexed: 0-1-2 and 0-2-3.
      for (const i of [0, 1, 2, 0, 2, 3]) {
        p.push(v[i][0], v[i][1], v[i][2]);
        n.push(normal[0], normal[1], normal[2]);
      }
    }
  }
  build(): FloorDetails {
    const out: FloorDetails = {};
    for (const k of Object.keys(this.pos) as DetailKind[]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos[k]!, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nrm[k]!, 3));
      g.computeBoundingSphere();
      out[k] = g;
    }
    return out;
  }
}

type Side = { axis: "x" | "y"; at: number; from: number; to: number; out: -1 | 1 };

/** One window or door on a wall: frame, glass and, for wide ones, a mullion. Walls run along x (axis "y") or y. */
function opening(p: Parts, side: Side, c: number, w: number, z0: number, h: number) {
  const fd = 0.06; // frame depth
  const at = side.at + side.out * 0.03;
  const glassAt = side.at + side.out * 0.055;
  const along = (pos: number, len: number, depth: number, off: number, kind: DetailKind, zc: number, hz: number) =>
    side.axis === "y" ? p.box(kind, pos, off, zc, len, depth, hz) : p.box(kind, off, pos, zc, depth, len, hz);
  along(c, w + 0.16, fd, at, "frame", z0 + h / 2, h + 0.16);
  along(c, w, 0.03, glassAt, "glass", z0 + h / 2, h);
  if (w > 1.3) along(c, 0.07, 0.05, side.at + side.out * 0.075, "frame", z0 + h / 2, h);
  // Sill on windows, not doors.
  if (z0 > 0.5) along(c, w + 0.3, 0.22, side.at + side.out * 0.11, "stone", z0 - 0.05, 0.08);
}

/** Bays along a wall: one opening per ~2.7 m, the first over the balcony a door when there is one. */
function wall(p: Parts, side: Side, floorZ: number, opts: { door?: [number, number]; tall?: boolean }) {
  const len = side.to - side.from;
  if (len < 1.6) return;
  const n = Math.max(1, Math.floor(len / 2.7));
  const bw = len / n;
  for (let i = 0; i < n; i++) {
    const c = side.from + bw * (i + 0.5);
    const onBalcony = opts.door && c > opts.door[0] && c < opts.door[1];
    if (opts.tall) opening(p, side, c, Math.min(bw - 0.5, 2.4), floorZ + 0.15, H - 0.65);
    else if (onBalcony) opening(p, side, c, Math.min(bw - 0.6, 1.8), floorZ + 0.12, DOOR_H);
    else opening(p, side, c, Math.min(bw - 0.9, 1.5), floorZ + SILL, WIN_H);
  }
}

/** Slab, glass panels and a top rail along the open edges of a balcony or terrace. */
function balcony(p: Parts, r: { x0: number; x1: number; y0: number; y1: number }, floorZ: number, outEdge: "y0" | "y1", closedEdges: ("x0" | "x1")[] = []) {
  const w = r.x1 - r.x0;
  const d = r.y1 - r.y0;
  p.box("slab", (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, floorZ + 0.08, w, d, 0.18);
  const z = floorZ + 0.17 + RAIL_H / 2;
  const y = outEdge === "y0" ? r.y0 + 0.04 : r.y1 - 0.04;
  p.box("railGlass", (r.x0 + r.x1) / 2, y, z, w - 0.08, 0.03, RAIL_H - 0.08);
  p.box("metal", (r.x0 + r.x1) / 2, y, z + RAIL_H / 2, w, 0.07, 0.05);
  for (const edge of ["x0", "x1"] as const) {
    if (closedEdges.includes(edge)) continue;
    const x = edge === "x0" ? r.x0 + 0.04 : r.x1 - 0.04;
    p.box("railGlass", x, (r.y0 + r.y1) / 2, z, 0.03, d - 0.08, RAIL_H - 0.08);
    p.box("metal", x, (r.y0 + r.y1) / 2, z + RAIL_H / 2, 0.07, d, 0.05);
  }
}

/** Gaps in the front row: where the stair and lift core meets the façade. */
function frontGaps(block: BlockDef, floor: number): [number, number][] {
  const fps = floorTemplate(block, floor).apartments.map((t) => bounds(t.footprint));
  const front = Math.min(...fps.map((f) => f.y0));
  const row = fps.filter((f) => Math.abs(f.y0 - front) < EPS).sort((a, b) => a.x0 - b.x0);
  const gaps: [number, number][] = [];
  let x = 0;
  for (const f of row) {
    if (f.x0 - x > 0.5) gaps.push([x, f.x0]);
    x = f.x1;
  }
  if (block.width - x > 0.5) gaps.push([x, block.width]);
  return gaps;
}

export function floorDetails(block: BlockDef, floor: number): FloorDetails {
  const p = new Parts(block);
  const tmpl = floorTemplate(block, floor);
  const fps = tmpl.apartments.map((t) => bounds(t.footprint));
  const front = Math.min(...fps.map((f) => f.y0));
  const z = floor * H;
  const top = floor === block.levels - 1;

  tmpl.apartments.forEach((t, i) => {
    const r = fps[i];
    const out = t.parts.find((q) => q.kind === "balcon" || q.kind === "terasa")!;
    const b = bounds(out.polygon);
    const door: [number, number] = [b.x0, b.x1];
    // Outside walls only: the front (or the setback front of a penthouse), the back and the two gable ends.
    if (Math.abs(r.y0 - front) < EPS) wall(p, { axis: "y", at: r.y0, from: r.x0, to: r.x1, out: -1 }, z, { door: t.facade === "front" ? door : undefined, tall: top });
    if (Math.abs(r.y1 - block.depth) < EPS) wall(p, { axis: "y", at: r.y1, from: r.x0, to: r.x1, out: 1 }, z, { door: t.facade === "back" ? door : undefined });
    if (r.x0 < EPS) wall(p, { axis: "x", at: 0, from: r.y0, to: r.y1, out: -1 }, z, {});
    if (Math.abs(r.x1 - block.width) < EPS) wall(p, { axis: "x", at: block.width, from: r.y0, to: r.y1, out: 1 }, z, {});
    if (top) balcony(p, b, z, "y0");
    else balcony(p, b, z, t.facade === "front" ? "y0" : "y1");
  });

  // Stairwell glazing on the core where it meets the front façade, and an entrance with a canopy on the ground floor.
  for (const [g0, g1] of frontGaps(block, floor)) {
    const c = (g0 + g1) / 2;
    const w = g1 - g0;
    const side: Side = { axis: "y", at: front, from: g0, to: g1, out: -1 };
    if (floor === 0) {
      opening(p, side, c, w - 0.5, 0.05, 2.6);
      p.box("slab", c, front - 1.0, 2.95, w + 1.6, 2.0, 0.18);
      p.box("metal", c - w / 2 - 0.7, front - 1.85, 1.5, 0.09, 0.09, 2.9);
      p.box("metal", c + w / 2 + 0.7, front - 1.85, 1.5, 0.09, 0.09, 2.9);
    } else if (!top) {
      p.box("glass", c, front - 0.04, z + H / 2, w - 0.7, 0.03, H - 0.5);
    }
  }

  // The slab line between floors, all round the floor's outline.
  if (floor > 0) {
    const zb = z - 0.02;
    const yMid = (front + block.depth) / 2;
    p.box("slab", block.width / 2, front - 0.06, zb, block.width + 0.24, 0.14, 0.24);
    p.box("slab", block.width / 2, block.depth + 0.06, zb, block.width + 0.24, 0.14, 0.24);
    p.box("slab", -0.06, yMid, zb, 0.14, block.depth - front, 0.24);
    p.box("slab", block.width + 0.06, yMid, zb, 0.14, block.depth - front, 0.24);
  }

  // The ground floor sits on a stone plinth.
  if (floor === 0) {
    p.box("stone", block.width / 2, block.depth / 2, 0.2, block.width + 0.3, block.depth + 0.3, 0.4);
  }

  // Roof: parapet round the top floor, the lift and stair housing over the core, and two plant boxes.
  if (top) {
    const zr = block.levels * H + 0.2;
    const pw = 0.25;
    const ph = 0.9;
    const d = block.depth - front;
    p.box("slab", block.width / 2, front + pw / 2, zr + ph / 2, block.width, pw, ph);
    p.box("slab", block.width / 2, block.depth - pw / 2, zr + ph / 2, block.width, pw, ph);
    p.box("slab", pw / 2, front + d / 2, zr + ph / 2, pw, d, ph);
    p.box("slab", block.width - pw / 2, front + d / 2, zr + ph / 2, pw, d, ph);
    const mid = block.width / 2;
    p.box("stone", mid, front + d * 0.45, zr + 1.3, 2.8, 4.2, 2.6);
    p.box("metal", mid - block.width * 0.25, front + d * 0.6, zr + 0.55, 2.2, 1.4, 1.1);
    p.box("metal", mid + block.width * 0.25, front + d * 0.4, zr + 0.55, 1.6, 1.6, 1.1);
  }
  return p.build();
}
