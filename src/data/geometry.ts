// The single source for the project's shapes (spec §5.2): the inventory, the SVG floor plans and the 3D model
// are all built from these rectangles. Metres, block-local (see src/core/types.ts).
import type { ApartmentTemplate, BlockDef, FloorTemplate, Polygon, Room, RoomKind, Rooms } from "../core/types";

export const STOREY_HEIGHT = 3.1;
const BALCONY_DEPTH = 1.5;
const FRONT_ROW: [number, number] = [0, 6.5];
const BACK_ROW: [number, number] = [8, 13.5];
const DEPTH = 13.5;

export const rect = (x0: number, y0: number, x1: number, y1: number): Polygon => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

type Slice = { kind: RoomKind; name: string; share: number } | { split: true; share: number };

// Rooms are slices along the width, from the left edge. The last slice is split by depth into a bathroom
// (away from the façade) and a hall (towards the corridor), so the rooms tile the rectangle exactly.
// Studios and 2- and 3-room apartments: slices along the width. Penthouses have their own plan (penthouseRooms).
const SLICES: Record<1 | 2 | 3, Slice[]> = {
  1: [{ kind: "living", name: "Living cu loc de dormit", share: 0.65 }, { split: true, share: 0.35 }],
  2: [
    { kind: "living", name: "Living + bucătărie", share: 0.5 },
    { kind: "dormitor", name: "Dormitor", share: 0.3 },
    { split: true, share: 0.2 },
  ],
  3: [
    { kind: "living", name: "Living + bucătărie", share: 0.4 },
    { kind: "dormitor", name: "Dormitor matrimonial", share: 0.25 },
    { kind: "dormitor", name: "Dormitor 2", share: 0.2 },
    { split: true, share: 0.15 },
  ],
};

const r2 = (n: number) => Math.round(n * 1000) / 1000;

/** Penthouses get a proper two-row plan: the living room and the master bedroom open onto the terrace (the front
 * row), with two bedrooms, the bathroom and the hall behind. The rooms still tile the footprint exactly. */
function penthouseRooms(x0: number, y0: number, x1: number, y1: number, mirror: boolean): Room[] {
  const w = x1 - x0;
  const mid = r2(y0 + (y1 - y0) * 0.56);
  const back = r2((mid + y1) / 2);
  // Measured from the outer (gable) side, so the two penthouses on a floor mirror each other round the core.
  const at = (share: number) => (mirror ? r2(x1 - w * share) : r2(x0 + w * share));
  const span = (a: number, b: number): [number, number] => (mirror ? [at(b), at(a)] : [at(a), at(b)]);
  const room = (kind: RoomKind, name: string, [xa, xb]: [number, number], ya: number, yb: number): Room => ({ kind, name, polygon: rect(xa, ya, xb, yb) });
  return [
    room("living", "Living + bucătărie", span(0, 0.6), y0, mid),
    room("dormitor", "Dormitor matrimonial", span(0.6, 1), y0, mid),
    room("dormitor", "Dormitor 2", span(0, 0.36), mid, y1),
    room("dormitor", "Dormitor 3", span(0.36, 0.72), mid, y1),
    room("hol", "Hol", span(0.72, 1), mid, back),
    room("baie", "Baie", span(0.72, 1), back, y1),
  ];
}

function splitRooms(rooms: Rooms, x0: number, y0: number, x1: number, y1: number, facade: "front" | "back", mirror = false): Room[] {
  if (rooms === 4) {
    // The terrace fills the setback in front of the penthouse, across its full width.
    return [...penthouseRooms(x0, y0, x1, y1, mirror), { kind: "terasa", name: "Terasă", polygon: rect(x0, 0, x1, y0) }];
  }
  const w = x1 - x0;
  const parts: Room[] = [];
  let x = x0;
  const slices = SLICES[rooms as 1 | 2 | 3];
  slices.forEach((s, i) => {
    const xe = i === slices.length - 1 ? x1 : r2(x + w * s.share);
    if ("split" in s) {
      const mid = r2((y0 + y1) / 2);
      // The façade side is where the light is; the bathroom sits on the inner side.
      const [bath, hall] = facade === "front" ? [[mid, y1], [y0, mid]] : [[y0, mid], [mid, y1]];
      parts.push({ kind: "baie", name: "Baie", polygon: rect(x, bath[0], xe, bath[1]) });
      parts.push({ kind: "hol", name: "Hol", polygon: rect(x, hall[0], xe, hall[1]) });
    } else {
      parts.push({ kind: s.kind, name: s.name, polygon: rect(x, y0, xe, y1) });
    }
    x = xe;
  });
  // Balcony: 60% of the width, on the living room side, sticking out of the façade.
  const bw = r2(w * 0.6);
  if (facade === "front") parts.push({ kind: "balcon", name: "Balcon", polygon: rect(x0, y0 - BALCONY_DEPTH, x0 + bw, y0) });
  else parts.push({ kind: "balcon", name: "Balcon", polygon: rect(x0, y1, x0 + bw, y1 + BALCONY_DEPTH) });
  return parts;
}

function apt(key: string, rooms: Rooms, x0: number, row: [number, number], x1: number, facade: "front" | "back", mirror = false): ApartmentTemplate {
  const [y0, y1] = row;
  return { key, rooms, footprint: rect(x0, y0, x1, y1), facade, parts: splitRooms(rooms, x0, y0, x1, y1, facade, mirror) };
}

// Blocks A and C: 24 × 13.5 m, the stair and lift core at x 12–14 on the front and x 20–24 at the back.
const typicalAC: FloorTemplate = {
  id: "AC-typ",
  apartments: [
    apt("AC-typ-1", 3, 0, FRONT_ROW, 12, "front"),
    apt("AC-typ-2", 2, 14, FRONT_ROW, 24, "front"),
    apt("AC-typ-3", 1, 0, BACK_ROW, 7, "back"),
    apt("AC-typ-4", 3, 7, BACK_ROW, 20, "back"),
  ],
};

// Block B: 30 × 13.5 m, the core at x 16–20 on the front.
const typicalB: FloorTemplate = {
  id: "B-typ",
  apartments: [
    apt("B-typ-1", 2, 0, FRONT_ROW, 10, "front"),
    apt("B-typ-2", 1, 10, FRONT_ROW, 16, "front"),
    apt("B-typ-3", 2, 20, FRONT_ROW, 30, "front"),
    apt("B-typ-4", 3, 0, BACK_ROW, 13, "back"),
    apt("B-typ-5", 1, 13, BACK_ROW, 19, "back"),
    apt("B-typ-6", 2, 19, BACK_ROW, 30, "back"),
  ],
};

// Top floors: two penthouses set back 2 m from the front, either side of a 2 m core.
const SETBACK = 2;
function topFloor(prefix: string, width: number): FloorTemplate {
  const mid = width / 2;
  const row: [number, number] = [SETBACK, DEPTH];
  return {
    id: `${prefix}-top`,
    apartments: [apt(`${prefix}-top-1`, 4, 0, row, mid - 1, "front"), apt(`${prefix}-top-2`, 4, mid + 1, row, width, "front", true)],
  };
}

export const BLOCKS: BlockDef[] = [
  { id: "A", center: [-34, 6], rotationDeg: 90, width: 24, depth: DEPTH, levels: 7, typical: typicalAC, top: topFloor("A", 24) },
  { id: "B", center: [0, -8], rotationDeg: 0, width: 30, depth: DEPTH, levels: 9, typical: typicalB, top: topFloor("B", 30) },
  { id: "C", center: [34, 6], rotationDeg: 45, width: 24, depth: DEPTH, levels: 7, typical: typicalAC, top: topFloor("C", 24) },
];

export const blockById = (id: string): BlockDef | undefined => BLOCKS.find((b) => b.id === id);

export const floorTemplate = (block: BlockDef, floor: number): FloorTemplate =>
  floor === block.levels - 1 ? block.top : block.typical;

const ALL_TEMPLATES = new Map(
  BLOCKS.flatMap((b) => [...b.typical.apartments, ...b.top.apartments]).map((t) => [t.key, t] as const),
);
export const templateByKey = (key: string): ApartmentTemplate | undefined => ALL_TEMPLATES.get(key);
