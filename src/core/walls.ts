// Walls of one apartment, derived from its room rectangles (spec §5.2): every room edge becomes a wall segment.
// An edge two rooms share is an inside wall (with a door in the middle when it's long enough); an edge only one
// room has is either the outside façade (glazed) or a wall to the stairwell or a neighbour (solid).
import { bounds } from "./geometry";
import type { ApartmentTemplate, BlockDef, Polygon } from "./types";

export type WallKind = "inside" | "solid" | "facade";
export type WallSegment = {
  /** "h": runs along x at y = `at`; "v": runs along y at x = `at`. */
  dir: "h" | "v";
  at: number;
  from: number;
  to: number;
  kind: WallKind;
  /** For façade walls: which side is outside (−1 towards smaller coordinates, +1 towards larger). */
  out?: -1 | 1;
};

const INDOOR = new Set(["living", "dormitor", "baie", "hol"]);
const EPS = 1e-6;
const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

export const DOOR_WIDTH = 0.9;
/** Inside walls at least this long get a door in the middle. */
export const MIN_DOOR_WALL = 1.8;

export function unitWalls(t: ApartmentTemplate, block: BlockDef, floorFront: number): WallSegment[] {
  const rooms: Polygon[] = t.parts.filter((p) => INDOOR.has(p.kind)).map((p) => p.polygon);
  const lines = new Map<string, { dir: "h" | "v"; at: number; spans: [number, number][] }>();
  const add = (dir: "h" | "v", at: number, a: number, b: number) => {
    const key = `${dir}:${r6(at)}`;
    const line = lines.get(key) ?? { dir, at: r6(at), spans: [] };
    line.spans.push([r6(Math.min(a, b)), r6(Math.max(a, b))]);
    lines.set(key, line);
  };
  for (const poly of rooms) {
    const r = bounds(poly);
    add("h", r.y0, r.x0, r.x1);
    add("h", r.y1, r.x0, r.x1);
    add("v", r.x0, r.y0, r.y1);
    add("v", r.x1, r.y0, r.y1);
  }
  const out: WallSegment[] = [];
  for (const { dir, at, spans } of lines.values()) {
    const cuts = [...new Set(spans.flat())].sort((a, b) => a - b);
    for (let i = 0; i < cuts.length - 1; i++) {
      const [a, b] = [cuts[i], cuts[i + 1]];
      if (b - a < EPS) continue;
      const covered = spans.filter(([s, e]) => s <= a + EPS && e >= b - EPS).length;
      if (covered === 0) continue;
      if (covered >= 2) {
        out.push({ dir, at, from: a, to: b, kind: "inside" });
        continue;
      }
      // One room only: outside if it lies on the floor's outer outline, otherwise a wall to the core or a neighbour.
      const facadeOut =
        dir === "h" ? (Math.abs(at - floorFront) < EPS ? -1 : Math.abs(at - block.depth) < EPS ? 1 : 0) : at < EPS ? -1 : Math.abs(at - block.width) < EPS ? 1 : 0;
      out.push(facadeOut ? { dir, at, from: a, to: b, kind: "facade", out: facadeOut as -1 | 1 } : { dir, at, from: a, to: b, kind: "solid" });
    }
  }
  // Merge touching outer segments of the same kind on the same line.
  out.sort((p, q) => (p.dir + p.at).localeCompare(q.dir + q.at) || p.at - q.at || p.from - q.from);
  const merged: WallSegment[] = [];
  for (const w of out) {
    const last = merged[merged.length - 1];
    // Inside walls stay split where rooms change, so each pair of neighbouring rooms gets its own door.
    if (last && w.kind !== "inside" && last.dir === w.dir && last.at === w.at && last.kind === w.kind && last.out === w.out && Math.abs(last.to - w.from) < EPS) last.to = w.to;
    else merged.push({ ...w });
  }
  return merged;
}

/** Splits an inside wall around a centred door; other walls come back whole. */
export function withDoor(w: WallSegment): WallSegment[] {
  if (w.kind !== "inside" || w.to - w.from < MIN_DOOR_WALL) return [w];
  const mid = (w.from + w.to) / 2;
  return [
    { ...w, to: mid - DOOR_WIDTH / 2 },
    { ...w, from: mid + DOOR_WIDTH / 2 },
  ];
}
