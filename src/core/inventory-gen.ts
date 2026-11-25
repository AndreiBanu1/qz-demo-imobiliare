// Builds the apartment list from the geometry (spec §5.3). Deterministic: the same seed gives the same list,
// so scripts/build-inventory.ts can write src/data/inventory.json and a test can check it is current.
import { BLOCKS, floorTemplate } from "../data/geometry";
import { apartmentAreas, facing } from "./geometry";
import type { Apartment, Compass, Status } from "./types";

export const SEED = 59;
export const STATUS_COUNTS: Record<Status, number> = { liber: 56, rezervat: 15, vandut: 31 };

// Illustrative numbers, not market data (spec §5.3).
const BASE_EUR_PER_M2 = 2100;
const OUTDOOR_RATE = 0.3;
const FLOOR_PREMIUM = 0.015;
const PENTHOUSE_PREMIUM = 0.15;
const SOUTH_PREMIUM = 0.03;
const SOUTHISH: Compass[] = ["S", "SE", "SV"];

/** mulberry32: a tiny seeded PRNG, enough for a stable shuffle. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const apartmentId = (block: string, floor: number, position: number) =>
  `${block}-${floor}-${String(position).padStart(2, "0")}`;

export function buildInventory(seed: number): Apartment[] {
  const list: Omit<Apartment, "status">[] = [];
  for (const block of BLOCKS) {
    for (let floor = 0; floor < block.levels; floor++) {
      floorTemplate(block, floor).apartments.forEach((t, i) => {
        const { usable, outdoor } = apartmentAreas(t);
        const orientation = facing(t.facade, block.rotationDeg);
        const raw =
          (usable * BASE_EUR_PER_M2 + outdoor * BASE_EUR_PER_M2 * OUTDOOR_RATE) *
          (1 + FLOOR_PREMIUM * floor) *
          (t.rooms === 4 ? 1 + PENTHOUSE_PREMIUM : 1) *
          (SOUTHISH.includes(orientation) ? 1 + SOUTH_PREMIUM : 1);
        list.push({
          id: apartmentId(block.id, floor, i + 1),
          block: block.id,
          floor,
          position: i + 1,
          template: t.key,
          rooms: t.rooms,
          usableArea: usable,
          outdoorArea: outdoor,
          orientation,
          priceEur: Math.round(raw / 500) * 500,
        });
      });
    }
  }
  const statuses: Status[] = (Object.keys(STATUS_COUNTS) as Status[]).flatMap((s) => Array(STATUS_COUNTS[s]).fill(s));
  if (statuses.length !== list.length) throw new Error(`status counts (${statuses.length}) != apartments (${list.length})`);
  const rand = mulberry32(seed);
  for (let i = statuses.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [statuses[i], statuses[j]] = [statuses[j], statuses[i]];
  }
  return list.map((a, i) => ({ ...a, status: statuses[i] }));
}
