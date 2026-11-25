// World positions for the scene, derived from the same geometry as the plans (spec §5.2). World axes: x east,
// y up, z south. A block's group is placed at its centre and turned by rotation.y = −rotationDeg (clockwise from
// above), so inside the group local plan metres map to (x − width/2, z = y − depth/2).
import * as THREE from "three";
import { bounds, toWorld } from "@/core/geometry";
import type { Apartment, BlockDef } from "@/core/types";
import { BLOCKS, floorTemplate, STOREY_HEIGHT } from "@/data/geometry";
import { apartments, templateFor } from "@/data/inventory";

export const H = STOREY_HEIGHT;
export const blockRotation = (b: BlockDef) => (-b.rotationDeg * Math.PI) / 180;

export type AptBox = { apt: Apartment; block: BlockDef; cx: number; cz: number; w: number; d: number; y: number; facade: "front" | "back" };

/** Each apartment as a box in its block's local frame. */
export const APT_BOXES: AptBox[] = apartments.map((apt) => {
  const block = BLOCKS.find((b) => b.id === apt.block)!;
  const t = templateFor(apt);
  const r = bounds(t.footprint);
  return {
    apt,
    block,
    cx: (r.x0 + r.x1) / 2 - block.width / 2,
    cz: (r.y0 + r.y1) / 2 - block.depth / 2,
    w: r.x1 - r.x0,
    d: r.y1 - r.y0,
    y: apt.floor * H,
    facade: t.facade,
  };
});

/** The floor plate under the apartments (core and corridor), local frame. Top floors are set back. */
export function plateFor(block: BlockDef, floor: number) {
  const fps = floorTemplate(block, floor).apartments.map((t) => bounds(t.footprint));
  const y0 = Math.min(...fps.map((f) => f.y0));
  return { cx: 0, cz: (y0 + block.depth) / 2 - block.depth / 2, w: block.width, d: block.depth - y0 };
}

export function worldOfApartment(id: string): THREE.Vector3 | null {
  const box = APT_BOXES.find((b) => b.apt.id === id);
  if (!box) return null;
  const local: [number, number] = [box.cx + box.block.width / 2, box.cz + box.block.depth / 2];
  const [x, z] = toWorld(box.block, local);
  return new THREE.Vector3(x, box.y + H / 2, z);
}

export function worldOfBlock(b: BlockDef, floor: number | null = null): THREE.Vector3 {
  const y = floor === null ? (b.levels * H) / 2 : floor * H + H / 2;
  return new THREE.Vector3(b.center[0], y, b.center[1]);
}

export const roofOf = (b: BlockDef) => new THREE.Vector3(b.center[0], b.levels * H + 2.5, b.center[1]);
