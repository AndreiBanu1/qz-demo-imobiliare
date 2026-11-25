import { describe, expect, it } from "vitest";
import { apartmentAreas, facing, polygonArea, polygonsOverlap, toWorld } from "@/core/geometry";
import { BLOCKS } from "@/data/geometry";
import type { Polygon } from "@/core/types";

const INDOOR = new Set(["living", "dormitor", "baie", "hol"]);
const bounds = (p: Polygon) => ({
  x0: Math.min(...p.map((q) => q[0])),
  x1: Math.max(...p.map((q) => q[0])),
  y0: Math.min(...p.map((q) => q[1])),
  y1: Math.max(...p.map((q) => q[1])),
});

describe("geometry", () => {
  it("computes polygon areas", () => {
    expect(polygonArea([[0, 0], [3, 0], [3, 4], [0, 4]])).toBe(12);
    expect(polygonArea([[0, 0], [0, 4], [3, 4], [3, 0]])).toBe(12);
  });

  it("detects rectangle overlap but not shared edges", () => {
    const a: Polygon = [[0, 0], [2, 0], [2, 2], [0, 2]];
    expect(polygonsOverlap(a, [[1, 1], [3, 1], [3, 3], [1, 3]])).toBe(true);
    expect(polygonsOverlap(a, [[2, 0], [4, 0], [4, 2], [2, 2]])).toBe(false);
  });

  for (const block of BLOCKS) {
    for (const floor of [block.typical, block.top]) {
      describe(`${block.id} ${floor.id}`, () => {
        it("tiles each footprint with its indoor rooms", () => {
          for (const t of floor.apartments) {
            const indoor = t.parts.filter((p) => INDOOR.has(p.kind)).reduce((s, p) => s + polygonArea(p.polygon), 0);
            expect(indoor).toBeCloseTo(polygonArea(t.footprint), 2);
            expect(apartmentAreas(t).usable).toBeCloseTo(polygonArea(t.footprint), 2);
            expect(apartmentAreas(t).outdoor).toBeGreaterThan(0);
            for (const p of t.parts.filter((p) => INDOOR.has(p.kind))) {
              const b = bounds(p.polygon), f = bounds(t.footprint);
              expect(b.x0).toBeGreaterThanOrEqual(f.x0 - 1e-9);
              expect(b.x1).toBeLessThanOrEqual(f.x1 + 1e-9);
              expect(b.y0).toBeGreaterThanOrEqual(f.y0 - 1e-9);
              expect(b.y1).toBeLessThanOrEqual(f.y1 + 1e-9);
            }
          }
        });

        it("has no overlapping apartments, all inside the block", () => {
          const fs = floor.apartments.map((t) => t.footprint);
          for (let i = 0; i < fs.length; i++)
            for (let j = i + 1; j < fs.length; j++) expect(polygonsOverlap(fs[i], fs[j])).toBe(false);
          for (const f of fs) {
            const b = bounds(f);
            expect(b.x0).toBeGreaterThanOrEqual(0);
            expect(b.y0).toBeGreaterThanOrEqual(0);
            expect(b.x1).toBeLessThanOrEqual(block.width);
            expect(b.y1).toBeLessThanOrEqual(block.depth);
          }
        });

        it("puts the balcony or terrace on the apartment's façade", () => {
          for (const t of floor.apartments) {
            const out = t.parts.find((p) => p.kind === "balcon" || p.kind === "terasa")!;
            const b = bounds(out.polygon), f = bounds(t.footprint);
            if (t.facade === "front") expect(b.y1).toBeCloseTo(f.y0, 6);
            else expect(b.y0).toBeCloseTo(f.y1, 6);
          }
        });
      });
    }
  }

  it("uses unique template keys", () => {
    const templates = new Set(BLOCKS.flatMap((b) => [...b.typical.apartments, ...b.top.apartments]));
    const keys = [...templates].map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("turns façades into compass directions", () => {
    expect(facing("front", 0)).toBe("N");
    expect(facing("back", 0)).toBe("S");
    expect(facing("front", 90)).toBe("E");
    expect(facing("back", 90)).toBe("V");
    expect(facing("front", 45)).toBe("NE");
    expect(facing("back", 45)).toBe("SV");
    expect(facing("front", 315)).toBe("NV");
  });

  it("maps block-local points to the world", () => {
    const b = { ...BLOCKS[0], center: [10, 20] as [number, number], rotationDeg: 0 as const, width: 20, depth: 10 };
    expect(toWorld(b, [10, 5])).toEqual([10, 20]);
    expect(toWorld(b, [10, 0])).toEqual([10, 15]); // front edge is north (smaller z)
    const r = { ...b, rotationDeg: 90 as const };
    const [x, z] = toWorld(r, [10, 0]);
    expect(x).toBeCloseTo(15, 9); // front edge now faces east
    expect(z).toBeCloseTo(20, 9);
  });
});
