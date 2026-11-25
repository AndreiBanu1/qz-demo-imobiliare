// The explorer's selection (spec §7.2): overview → block → floor → apartment. A pure reducer, so the 3D view,
// its buttons and the URL all go through the same steps.
import { blockById } from "../data/geometry";
import { apartmentById } from "../data/inventory";
import { floorSlug, parseFloorSlug } from "./format";
import type { BlockId } from "./types";

export type SceneState = { block: BlockId | null; floor: number | null; apartment: string | null };
export type SceneAction =
  | { type: "block"; block: BlockId }
  | { type: "floor"; floor: number }
  | { type: "apartment"; id: string }
  | { type: "back" }
  | { type: "reset" };

export const OVERVIEW: SceneState = { block: null, floor: null, apartment: null };

const hasFloor = (block: BlockId, floor: number) => {
  const b = blockById(block);
  return !!b && floor >= 0 && floor < b.levels;
};

export function sceneReducer(s: SceneState, a: SceneAction): SceneState {
  switch (a.type) {
    case "block":
      return blockById(a.block) ? { block: a.block, floor: null, apartment: null } : s;
    case "floor":
      return s.block && hasFloor(s.block, a.floor) ? { block: s.block, floor: a.floor, apartment: null } : s;
    case "apartment": {
      const apt = apartmentById(a.id);
      return apt ? { block: apt.block, floor: apt.floor, apartment: apt.id } : s;
    }
    case "back":
      if (s.apartment) return { ...s, apartment: null };
      if (s.floor !== null) return { ...s, floor: null };
      return OVERVIEW;
    case "reset":
      return OVERVIEW;
  }
}

export const SCENE_PARAMS = ["bloc", "etaj", "ap"];

/** `bloc`, `etaj` (p or a number) and `ap`. Invalid or inconsistent values are dropped; an apartment wins. */
export function parseScene(sp: URLSearchParams): SceneState {
  const ap = sp.get("ap");
  if (ap) {
    const apt = apartmentById(ap);
    if (apt) return { block: apt.block, floor: apt.floor, apartment: apt.id };
  }
  const b = sp.get("bloc");
  if (!b || !blockById(b)) return OVERVIEW;
  const block = b as BlockId;
  const e = sp.get("etaj");
  const floor = e === null ? null : parseFloorSlug(e);
  return { block, floor: floor !== null && hasFloor(block, floor) ? floor : null, apartment: null };
}

/** Returns a copy of `sp` with the scene parameters replaced. */
export function writeScene(sp: URLSearchParams, s: SceneState): URLSearchParams {
  const out = new URLSearchParams(sp);
  for (const k of SCENE_PARAMS) out.delete(k);
  if (s.apartment) out.set("ap", s.apartment);
  else if (s.block) {
    out.set("bloc", s.block);
    if (s.floor !== null) out.set("etaj", floorSlug(s.floor));
  }
  return out;
}
