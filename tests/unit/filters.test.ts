import { describe, expect, it } from "vitest";
import { DEFAULT_FILTERS, filterApartments, isDefault, parseFilters, serializeFilters, type Filters } from "@/core/filters";
import { apartments } from "@/data/inventory";

const all: Filters = { ...DEFAULT_FILTERS, status: [] };
const f = (over: Partial<Filters>): Filters => ({ ...all, ...over });

describe("filterApartments", () => {
  it("keeps everything with no filters and no status", () => {
    expect(filterApartments(apartments, all)).toHaveLength(102);
  });

  it("filters by each field", () => {
    expect(filterApartments(apartments, f({ rooms: [1] })).every((a) => a.rooms === 1)).toBe(true);
    expect(filterApartments(apartments, f({ blocks: ["B"] }))).toHaveLength(50);
    expect(filterApartments(apartments, f({ status: ["liber"] }))).toHaveLength(56);
    expect(filterApartments(apartments, f({ floor: { min: 0, max: 0 } }))).toHaveLength(14);
    const cheap = filterApartments(apartments, f({ price: { min: null, max: 100000 } }));
    expect(cheap.length).toBeGreaterThan(0);
    expect(cheap.every((a) => a.priceEur <= 100000)).toBe(true);
  });

  it("treats min = max as an exact match", () => {
    const area = apartments[0].usableArea;
    const got = filterApartments(apartments, f({ area: { min: area, max: area } }));
    expect(got.length).toBeGreaterThan(0);
    expect(got.every((a) => a.usableArea === area)).toBe(true);
  });

  it("combines filters", () => {
    const got = filterApartments(apartments, f({ rooms: [2, 3], blocks: ["A", "C"], status: ["liber"], floor: { min: 1, max: 5 } }));
    expect(got.every((a) => [2, 3].includes(a.rooms) && a.block !== "B" && a.status === "liber" && a.floor >= 1 && a.floor <= 5)).toBe(true);
  });

  it("can match nothing", () => {
    expect(filterApartments(apartments, f({ rooms: [4], blocks: ["A"], floor: { min: 0, max: 2 } }))).toEqual([]);
  });
});

describe("URL round-trip", () => {
  const samples: Filters[] = [
    DEFAULT_FILTERS,
    { ...DEFAULT_FILTERS, rooms: [2, 3] },
    { ...DEFAULT_FILTERS, area: { min: 40, max: 80 }, price: { min: null, max: 150000 } },
    { ...DEFAULT_FILTERS, floor: { min: 0, max: 4 }, blocks: ["A", "C"] },
    { ...DEFAULT_FILTERS, status: ["liber", "rezervat", "vandut"], rooms: [4] },
    { ...DEFAULT_FILTERS, status: ["rezervat"] },
  ];
  it.each(samples.map((s, i) => [i, s] as const))("sample %i survives the URL", (_, s) => {
    expect(parseFilters(serializeFilters(s))).toEqual(s);
  });

  it("writes nothing for the default", () => {
    expect(serializeFilters(DEFAULT_FILTERS).toString()).toBe("");
    expect(isDefault(DEFAULT_FILTERS)).toBe(true);
  });

  it("uses the documented parameter names", () => {
    const sp = serializeFilters({ ...DEFAULT_FILTERS, rooms: [1, 2], floor: { min: 0, max: 5 }, blocks: ["A"], status: ["liber", "rezervat", "vandut"] });
    expect(sp.toString()).toBe("camere=1%2C2&etaje=p-5&status=toate&blocuri=A");
  });

  it("ignores invalid values, one filter at a time", () => {
    expect(parseFilters(new URLSearchParams("camere=9&pret=abc&blocuri=Z&etaje=5-1&status=x"))).toEqual(DEFAULT_FILTERS);
    expect(parseFilters(new URLSearchParams("camere=9&suprafata=40-"))).toEqual({ ...DEFAULT_FILTERS, area: { min: 40, max: null } });
  });
});
