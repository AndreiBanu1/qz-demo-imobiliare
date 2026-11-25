// Filters (spec §8). The floor and block filters use `etaje` and `blocuri`, because `bloc` and `etaj` hold the
// 3D selection (spec §7.2) in the same URL. One pure function plus the URL round-trip, shared by the 3D view,
// the 2D list and the URL.
import type { Apartment, BlockId, Rooms, Status } from "./types";

export type Range = { min: number | null; max: number | null };
export type Filters = { rooms: Rooms[]; area: Range; price: Range; floor: Range; status: Status[]; blocks: BlockId[] };

const ANY: Range = { min: null, max: null };
export const ALL_STATUSES: Status[] = ["liber", "rezervat", "vandut"];
export const DEFAULT_FILTERS: Filters = { rooms: [], area: ANY, price: ANY, floor: ANY, status: ["liber"], blocks: [] };

const inRange = (v: number, r: Range) => (r.min === null || v >= r.min) && (r.max === null || v <= r.max);

export function filterApartments(list: Apartment[], f: Filters): Apartment[] {
  return list.filter(
    (a) =>
      (f.rooms.length === 0 || f.rooms.includes(a.rooms)) &&
      (f.blocks.length === 0 || f.blocks.includes(a.block)) &&
      (f.status.length === 0 || f.status.includes(a.status)) &&
      inRange(a.usableArea, f.area) &&
      inRange(a.priceEur, f.price) &&
      inRange(a.floor, f.floor),
  );
}

const ROOMS: Rooms[] = [1, 2, 3, 4];
const BLOCKS: BlockId[] = ["A", "B", "C"];

function parseList<T>(raw: string | null, allowed: readonly T[], read: (s: string) => T): T[] | null {
  if (raw === null || raw === "") return null;
  const items = raw.split(",").map((s) => read(s.trim()));
  if (items.some((i) => !allowed.includes(i))) return null;
  return allowed.filter((a) => items.includes(a)); // canonical order, no duplicates
}

// "40-80", "40-", "-80". The floor range also accepts "p" for the ground floor.
function parseRange(raw: string | null, floor = false): Range | null {
  if (raw === null || raw === "") return null;
  const m = /^([^-]*)-([^-]*)$/.exec(raw);
  if (!m) return null;
  const num = (s: string): number | null | undefined => {
    if (s === "") return null;
    if (floor && (s === "p" || s === "P")) return 0;
    if (!/^\d+(\.\d+)?$/.test(s)) return undefined;
    return Number(s);
  };
  const min = num(m[1]);
  const max = num(m[2]);
  if (min === undefined || max === undefined || (min === null && max === null)) return null;
  if (min !== null && max !== null && min > max) return null;
  return { min, max };
}

/** Invalid or unknown values are dropped for that filter only (spec §8). */
export function parseFilters(sp: URLSearchParams): Filters {
  const status = sp.get("status");
  return {
    rooms: parseList(sp.get("camere"), ROOMS, (s) => Number(s) as Rooms) ?? [],
    area: parseRange(sp.get("suprafata")) ?? ANY,
    price: parseRange(sp.get("pret")) ?? ANY,
    floor: parseRange(sp.get("etaje"), true) ?? ANY,
    status: status === "toate" ? [...ALL_STATUSES] : (parseList(status, ALL_STATUSES, (s) => s as Status) ?? ["liber"]),
    blocks: parseList(sp.get("blocuri"), BLOCKS, (s) => s as BlockId) ?? [],
  };
}

const rangeText = (r: Range, floor = false) => {
  const v = (n: number | null) => (n === null ? "" : floor && n === 0 ? "p" : String(n));
  return `${v(r.min)}-${v(r.max)}`;
};
const isAny = (r: Range) => r.min === null && r.max === null;

/** Writes only what differs from the default. */
export function serializeFilters(f: Filters): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.rooms.length) sp.set("camere", f.rooms.join(","));
  if (!isAny(f.area)) sp.set("suprafata", rangeText(f.area));
  if (!isAny(f.price)) sp.set("pret", rangeText(f.price));
  if (!isAny(f.floor)) sp.set("etaje", rangeText(f.floor, true));
  const st = ALL_STATUSES.filter((s) => f.status.includes(s));
  // No status ticked filters nothing out, the same as all three.
  if (st.length === 3 || st.length === 0) sp.set("status", "toate");
  else if (!(st.length === 1 && st[0] === "liber")) sp.set("status", st.join(","));
  if (f.blocks.length) sp.set("blocuri", f.blocks.join(","));
  return sp;
}

export const isDefault = (f: Filters): boolean => serializeFilters(f).toString() === "";

/** The parameter names filters own, so other state in the URL (the scene) can be kept apart. */
export const FILTER_PARAMS = ["camere", "suprafata", "pret", "etaje", "status", "blocuri"];
