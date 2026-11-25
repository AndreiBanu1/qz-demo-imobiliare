import type { Compass, Rooms, Status } from "./types";

// Fixed formatting, not Intl with the visitor's locale: prerendered HTML must not depend on the browser (spec §4).
const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

// A no-break space keeps the number and its unit on one line.
const NBSP = "\u00a0";

/** 128500 → "128.500 €" (with a no-break space) */
export const formatPrice = (n: number): string => `${thousands(n)}${NBSP}€`;

/** 54.2 → "54,20 m²" (with a no-break space) */
export const formatArea = (n: number): string => `${n.toFixed(2).replace(".", ",")}${NBSP}m²`;

export const floorLabel = (f: number): string => (f === 0 ? "P" : String(f));
export const floorName = (f: number): string => (f === 0 ? "parter" : `etajul ${f}`);
export const floorSlug = (f: number): string => (f === 0 ? "p" : String(f));

/** "p" → 0, "4" → 4; anything else → null. Whether the floor exists in a block is the caller's check. */
export function parseFloorSlug(s: string): number | null {
  if (s === "p" || s === "P") return 0;
  return /^[1-9]\d?$/.test(s) ? Number(s) : null;
}

const ROOMS: Record<Rooms, string> = { 1: "Garsonieră", 2: "2 camere", 3: "3 camere", 4: "Penthouse 4 camere" };
export const roomsLabel = (r: Rooms): string => ROOMS[r];

const STATUS: Record<Status, string> = { liber: "Liber", rezervat: "Rezervat", vandut: "Vândut" };
export const statusLabel = (s: Status): string => STATUS[s];

const COMPASS: Record<Compass, string> = {
  N: "nord",
  NE: "nord-est",
  E: "est",
  SE: "sud-est",
  S: "sud",
  SV: "sud-vest",
  V: "vest",
  NV: "nord-vest",
};
export const orientationLabel = (c: Compass): string => COMPASS[c];

/** Romanian plural with „de” from 20 up: 1 apartament, 3 apartamente, 24 de apartamente. */
export function countLabel(n: number, one: string, many: string): string {
  if (n === 1) return `1 ${one}`;
  const mod = n % 100;
  return n >= 20 && (mod === 0 || mod >= 20) ? `${n} de ${many}` : `${n} ${many}`;
}
