import type { ApartmentTemplate, BlockDef, Compass, Polygon, Pt } from "./types";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Shoelace formula, absolute value. */
export function polygonArea(p: Polygon): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

const INDOOR = new Set(["living", "dormitor", "baie", "hol"]);

export function apartmentAreas(t: ApartmentTemplate): { usable: number; outdoor: number } {
  let usable = 0;
  let outdoor = 0;
  for (const part of t.parts) {
    if (INDOOR.has(part.kind)) usable += polygonArea(part.polygon);
    else outdoor += polygonArea(part.polygon);
  }
  return { usable: round2(usable), outdoor: round2(outdoor) };
}

const COMPASS: Compass[] = ["N", "NE", "E", "SE", "S", "SV", "V", "NV"];

/** The front façade faces north when the block isn't rotated; rotation is clockwise seen from above. */
export function facing(facade: "front" | "back", rotationDeg: number): Compass {
  const deg = (rotationDeg + (facade === "back" ? 180 : 0)) % 360;
  return COMPASS[Math.round(deg / 45) % 8];
}

/** Block-local metres → world (x east, z south): rotate clockwise around the block's centre, then translate. */
export function toWorld(block: Pick<BlockDef, "center" | "rotationDeg" | "width" | "depth">, p: Pt): Pt {
  const rx = p[0] - block.width / 2;
  const ry = p[1] - block.depth / 2;
  const a = (block.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return [block.center[0] + rx * cos - ry * sin, block.center[1] + rx * sin + ry * cos];
}

const box = (p: Polygon) => ({
  x0: Math.min(...p.map((q) => q[0])),
  x1: Math.max(...p.map((q) => q[0])),
  y0: Math.min(...p.map((q) => q[1])),
  y1: Math.max(...p.map((q) => q[1])),
});

/** Axis-aligned rectangles only (every template is one). Touching edges don't count as overlap. */
export function polygonsOverlap(a: Polygon, b: Polygon): boolean {
  const p = box(a);
  const q = box(b);
  const eps = 1e-9;
  return p.x0 < q.x1 - eps && q.x0 < p.x1 - eps && p.y0 < q.y1 - eps && q.y0 < p.y1 - eps;
}

export const bounds = box;
