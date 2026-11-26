import { describe, expect, it } from "vitest";
import { DOOR_WIDTH, unitWalls, withDoor } from "@/core/walls";
import { bounds } from "@/core/geometry";
import { BLOCKS } from "@/data/geometry";

const len = (w: { from: number; to: number }) => w.to - w.from;

describe("penthouse walls", () => {
  for (const block of BLOCKS) {
    for (const t of block.top.apartments) {
      const f = bounds(t.footprint);
      const walls = unitWalls(t, block, f.y0);
      it(`${t.key}: the outline adds up to the footprint's perimeter`, () => {
        const outline = walls.filter((w) => w.kind !== "inside").reduce((s, w) => s + len(w), 0);
        expect(outline).toBeCloseTo(2 * (f.x1 - f.x0) + 2 * (f.y1 - f.y0), 6);
      });
      it(`${t.key}: the terrace side and the back are glazed façade; the side to the core is solid`, () => {
        const front = walls.filter((w) => w.dir === "h" && Math.abs(w.at - f.y0) < 1e-6);
        expect(front.every((w) => w.kind === "facade" && w.out === -1)).toBe(true);
        const back = walls.filter((w) => w.dir === "h" && Math.abs(w.at - block.depth) < 1e-6);
        expect(back.every((w) => w.kind === "facade" && w.out === 1)).toBe(true);
        const coreSide = f.x0 < 1e-6 ? f.x1 : f.x0;
        expect(walls.filter((w) => w.dir === "v" && Math.abs(w.at - coreSide) < 1e-6).every((w) => w.kind === "solid")).toBe(true);
      });
      it(`${t.key}: every room has a door, and every door is between two rooms`, () => {
        const inside = walls.filter((w) => w.kind === "inside");
        const rooms = t.parts.filter((p) => !["balcon", "terasa"].includes(p.kind)).map((p) => bounds(p.polygon));
        const touches = (w: (typeof inside)[number], r: ReturnType<typeof bounds>) =>
          w.dir === "h"
            ? (Math.abs(r.y0 - w.at) < 1e-6 || Math.abs(r.y1 - w.at) < 1e-6) && r.x0 <= w.from + 1e-6 && r.x1 >= w.to - 1e-6
            : (Math.abs(r.x0 - w.at) < 1e-6 || Math.abs(r.x1 - w.at) < 1e-6) && r.y0 <= w.from + 1e-6 && r.y1 >= w.to - 1e-6;
        for (const w of inside) expect(rooms.filter((r) => touches(w, r))).toHaveLength(2);
        const withDoors = inside.filter((w) => withDoor(w).length === 2);
        for (const w of withDoors) {
          const [a, b] = withDoor(w);
          expect(b.from - a.to).toBeCloseTo(DOOR_WIDTH, 6);
        }
        for (const r of rooms) expect(withDoors.some((w) => touches(w, r)), `room at ${r.x0},${r.y0}`).toBe(true);
      });
    }
  }
});
