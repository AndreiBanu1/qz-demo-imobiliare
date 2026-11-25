import type { Apartment, ApartmentTemplate, BlockId } from "../core/types";
import { blockById, templateByKey } from "./geometry";
import data from "./inventory.json";

export const apartments = data as Apartment[];

const byId = new Map(apartments.map((a) => [a.id, a] as const));
export const apartmentById = (id: string): Apartment | undefined => byId.get(id);

export function templateFor(a: Apartment): ApartmentTemplate {
  const t = templateByKey(a.template);
  if (!t) throw new Error(`no template ${a.template}`);
  return t;
}

export function floorsOf(block: BlockId): number[] {
  const b = blockById(block);
  return b ? Array.from({ length: b.levels }, (_, i) => i) : [];
}

export const apartmentsOn = (block: BlockId, floor: number): Apartment[] =>
  apartments.filter((a) => a.block === block && a.floor === floor);
