// The penthouse "dollhouse" (spec §7, the premium view): one apartment built from its plan rectangles, with
// floors per room, walls from src/core/walls.ts (inside walls with doors, solid walls, glazed façades), simple
// furniture and the terrace. All boxes, merged per material, so a penthouse is about a dozen draw calls.
import * as THREE from "three";
import { bounds, polygonArea } from "@/core/geometry";
import { formatArea } from "@/core/format";
import { unitWalls, withDoor, type WallSegment } from "@/core/walls";
import type { Apartment, Room } from "@/core/types";
import { blockById } from "@/data/geometry";
import { templateFor } from "@/data/inventory";
import { BoxWriter } from "./details";

export type UnitKind = "oak" | "tile" | "deck" | "wall" | "glass" | "frame" | "fabric" | "walnut" | "white" | "plant" | "railGlass" | "metal" | "rug";
// Dollhouse view: walls are cut at a little over waist height so the rooms and furniture read from above.
export const WALL_H = 1.4;

type Rect = { x0: number; x1: number; y0: number; y1: number };

function wallBoxes(w: BoxWriter<UnitKind>, seg: WallSegment) {
  const len = seg.to - seg.from;
  const mid = (seg.from + seg.to) / 2;
  const put = (kind: UnitKind, along: number, l: number, t: number, z: number, h: number, offset = 0) =>
    seg.dir === "h" ? w.box(kind, along, seg.at + offset, z, l, t, h) : w.box(kind, seg.at + offset, along, z, t, l, h);
  if (seg.kind === "inside") {
    for (const part of withDoor(seg)) put("wall", (part.from + part.to) / 2, part.to - part.from, 0.12, WALL_H / 2, WALL_H);
    return;
  }
  if (seg.kind === "solid") {
    put("wall", mid, len, 0.25, WALL_H / 2, WALL_H);
    return;
  }
  // Glazed façade: a low upstand, floor-to-ceiling glass with mullions, and a head beam.
  const o = (seg.out ?? 1) * 0.06;
  put("wall", mid, len, 0.25, 0.06, 0.12);
  put("glass", mid, len - 0.1, 0.04, (0.12 + WALL_H) / 2, WALL_H - 0.12, o);
  put("frame", mid, len, 0.1, WALL_H - 0.08, 0.16, o);
  const n = Math.max(1, Math.round(len / 1.8));
  for (let i = 0; i <= n; i++) put("frame", seg.from + (len * i) / n, 0.07, 0.1, WALL_H / 2, WALL_H, o);
}

/** Simple furniture, placed from the room rectangle: enough to read each room's use at a glance. `backOut` is the
 * plan y of the façade at the back of the block, so beds go against an inside wall, not the glass. */
function furnish(w: BoxWriter<UnitKind>, room: Room, backOut: number) {
  const r: Rect = bounds(room.polygon);
  const cx = (r.x0 + r.x1) / 2;
  const cy = (r.y0 + r.y1) / 2;
  const W = r.x1 - r.x0;
  const D = r.y1 - r.y0;
  // +1 when the room's inside wall is towards larger y; −1 for rooms whose larger-y side is the back façade.
  const back = Math.abs(r.y1 - backOut) < 1e-6 ? -1 : 1;
  switch (room.kind) {
    case "living": {
      const sofaY = cy + back * 0.4;
      w.box("rug", cx, sofaY - back * 1.3, 0.015, Math.min(3, W - 0.8), 2.2, 0.01);
      w.box("fabric", cx, sofaY, 0.22, Math.min(2.6, W - 1), 0.95, 0.42);
      w.box("fabric", cx, sofaY + back * 0.38, 0.5, Math.min(2.6, W - 1), 0.2, 0.55);
      w.box("walnut", cx, sofaY - back * 1.3, 0.2, 1.2, 0.6, 0.4);
      // Kitchen run along the back wall, with a dining table between it and the sofa.
      const backY = back > 0 ? r.y1 - 0.35 : r.y0 + 0.35;
      w.box("white", cx, backY, 0.45, Math.min(3.6, W - 0.8), 0.62, 0.9);
      w.box("walnut", cx, backY, 0.92, Math.min(3.6, W - 0.8), 0.64, 0.04);
      const tableY = (sofaY + backY) / 2;
      w.box("walnut", cx, tableY, 0.74, 1.8, 0.9, 0.05);
      for (const dx of [-0.6, 0, 0.6]) for (const dy of [-0.65, 0.65]) w.box("fabric", cx + dx, tableY + dy, 0.24, 0.42, 0.42, 0.48);
      break;
    }
    case "dormitor": {
      // Bed with its headboard against the back wall, nightstands either side, a wardrobe on the side wall.
      const bw = Math.min(1.6, W - 0.8);
      const headY = back > 0 ? r.y1 - 0.2 : r.y0 + 0.2;
      const bedY = headY - back * 1.05;
      w.box("white", cx, bedY, 0.26, bw, 2.0, 0.32);
      w.box("fabric", cx, bedY - back * 0.35, 0.44, bw + 0.04, 1.1, 0.06);
      w.box("walnut", cx, headY, 0.55, bw + 0.2, 0.08, 1.1);
      for (const side of [-1, 1]) w.box("walnut", cx + side * (bw / 2 + 0.3), headY - back * 0.25, 0.25, 0.4, 0.4, 0.5);
      // Kept below the cut walls, like everything else in the dollhouse.
      w.box("walnut", r.x0 + 0.32, cy - back * 0.4, 0.6, 0.6, Math.min(1.8, D - 2.8), 1.2);
      break;
    }
    case "baie": {
      w.box("white", r.x0 + Math.min(0.45, W / 2 - 0.1), cy, 0.28, 0.75, Math.min(1.7, D - 0.3), 0.56);
      w.box("white", r.x1 - 0.3, r.y0 + 0.5, 0.42, 0.45, 0.6, 0.84);
      break;
    }
    case "hol":
      w.box("walnut", r.x1 - 0.25, cy, 0.6, 0.4, Math.min(1.6, D - 0.6), 1.2);
      break;
    default:
      break;
  }
}

function terrace(w: BoxWriter<UnitKind>, r: Rect) {
  const W = r.x1 - r.x0;
  w.box("deck", (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, -0.06, W, r.y1 - r.y0, 0.12);
  // Glass railing on the open edges.
  w.box("railGlass", (r.x0 + r.x1) / 2, r.y0 + 0.04, 0.55, W - 0.08, 0.03, 0.97);
  w.box("metal", (r.x0 + r.x1) / 2, r.y0 + 0.04, 1.05, W, 0.06, 0.05);
  for (const x of [r.x0 + 0.04, r.x1 - 0.04]) {
    w.box("railGlass", x, (r.y0 + r.y1) / 2, 0.55, 0.03, r.y1 - r.y0 - 0.08, 0.97);
    w.box("metal", x, (r.y0 + r.y1) / 2, 1.05, 0.06, r.y1 - r.y0, 0.05);
  }
  for (let x = r.x0 + 0.8; x < r.x1 - 0.5; x += 2.4) {
    w.box("white", x, r.y0 + 0.35, 0.25, 1.0, 0.45, 0.5);
    w.box("plant", x, r.y0 + 0.35, 0.62, 0.9, 0.4, 0.3);
  }
  for (const dx of [0.3, 1.2]) w.box("walnut", r.x0 + W * 0.3 + dx, (r.y0 + r.y1) / 2 + 0.1, 0.2, 0.7, 1.8, 0.25);
  w.box("metal", r.x0 + W * 0.7, (r.y0 + r.y1) / 2, 0.55, 0.9, 0.9, 0.05);
}

export type UnitModel = {
  geometries: Partial<Record<UnitKind, THREE.BufferGeometry>>;
  labels: { key: string; text: string; area: string; pos: [number, number, number] }[];
  /** Radius for framing the camera. */
  radius: number;
};

export function buildUnit(apt: Apartment): UnitModel {
  const t = templateFor(apt);
  const block = blockById(apt.block)!;
  const fp = bounds(t.footprint);
  const all = bounds(t.parts.flatMap((p) => p.polygon));
  const cx = (all.x0 + all.x1) / 2;
  const cy = (all.y0 + all.y1) / 2;
  const w = new BoxWriter<UnitKind>(cx, cy);

  const labels: UnitModel["labels"] = [];
  for (const room of t.parts) {
    const r = bounds(room.polygon);
    if (room.kind === "balcon" || room.kind === "terasa") terrace(w, r);
    else {
      w.box(room.kind === "baie" ? "tile" : "oak", (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, -0.06, r.x1 - r.x0, r.y1 - r.y0, 0.12);
      furnish(w, room, block.depth);
    }
    labels.push({
      key: `${room.kind}-${labels.length}`,
      text: room.name,
      area: formatArea(polygonArea(room.polygon)),
      pos: [(r.x0 + r.x1) / 2 - cx, room.kind === "terasa" || room.kind === "balcon" ? 1.4 : WALL_H + 0.4, (r.y0 + r.y1) / 2 - cy],
    });
  }
  for (const seg of unitWalls(t, block, fp.y0)) wallBoxes(w, seg);
  return { geometries: w.build(), labels, radius: Math.hypot(all.x1 - all.x0, all.y1 - all.y0) / 2 };
}
