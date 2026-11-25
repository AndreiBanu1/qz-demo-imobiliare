import { describe, expect, it } from "vitest";
import { buildInventory, SEED } from "@/core/inventory-gen";
import { apartments, apartmentsOn, floorsOf } from "@/data/inventory";
import { BLOCKS } from "@/data/geometry";
import data from "@/data/inventory.json";

describe("inventory", () => {
  it("is current with the generator", () => {
    expect(buildInventory(SEED)).toEqual(data);
  });

  it("has 102 apartments with unique ids", () => {
    expect(apartments).toHaveLength(102);
    expect(new Set(apartments.map((a) => a.id)).size).toBe(102);
  });

  it("matches the block and floor counts in spec §5.1", () => {
    const per = (b: string) => apartments.filter((a) => a.block === b).length;
    expect([per("A"), per("B"), per("C")]).toEqual([26, 50, 26]);
    for (const block of BLOCKS) {
      const typical = block.id === "B" ? 6 : 4;
      for (const f of floorsOf(block.id)) {
        expect(apartmentsOn(block.id, f)).toHaveLength(f === block.levels - 1 ? 2 : typical);
      }
    }
  });

  it("puts penthouses only on top floors", () => {
    for (const a of apartments) {
      const top = BLOCKS.find((b) => b.id === a.block)!.levels - 1;
      expect(a.rooms === 4).toBe(a.floor === top);
    }
  });

  it("has the exact status mix, with all three statuses in every block", () => {
    const count = (s: string) => apartments.filter((a) => a.status === s).length;
    expect([count("liber"), count("rezervat"), count("vandut")]).toEqual([56, 15, 31]);
    for (const b of ["A", "B", "C"]) {
      expect(new Set(apartments.filter((a) => a.block === b).map((a) => a.status)).size).toBe(3);
    }
  });

  it("has positive prices rounded to 500 and two-decimal areas", () => {
    for (const a of apartments) {
      expect(a.priceEur).toBeGreaterThan(0);
      expect(a.priceEur % 500).toBe(0);
      expect(Math.round(a.usableArea * 100) / 100).toBe(a.usableArea);
    }
  });

  it("uses ids of the form block-floor-position", () => {
    for (const a of apartments) expect(a.id).toBe(`${a.block}-${a.floor}-${String(a.position).padStart(2, "0")}`);
  });
});
