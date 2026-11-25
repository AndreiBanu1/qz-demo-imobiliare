// Shared types. Geometry is in metres, block-local: x runs along the block's width, y towards the back.
// The front façade is at y = 0 and faces local "−y", which is north when the block is not rotated.

export type Pt = [number, number];
export type Polygon = Pt[];

export type BlockId = "A" | "B" | "C";
export type Compass = "N" | "NE" | "E" | "SE" | "S" | "SV" | "V" | "NV";
export type Rooms = 1 | 2 | 3 | 4;
export type Status = "liber" | "rezervat" | "vandut";

export type RoomKind = "living" | "dormitor" | "baie" | "hol" | "balcon" | "terasa";
export type Room = { kind: RoomKind; name: string; polygon: Polygon };

export type ApartmentTemplate = {
  /** Unique across all templates, e.g. "AC-typ-1". */
  key: string;
  rooms: Rooms;
  /** The indoor rectangle. */
  footprint: Polygon;
  facade: "front" | "back";
  /** Indoor rooms tile the footprint exactly; the balcony or terrace lies outside it. */
  parts: Room[];
};

export type FloorTemplate = { id: string; apartments: ApartmentTemplate[] };

export type RotationDeg = 0 | 45 | 90 | 135 | 180 | 225 | 270 | 315;

export type BlockDef = {
  id: BlockId;
  /** World position of the block's centre: x east, z south. */
  center: Pt;
  rotationDeg: RotationDeg;
  width: number;
  depth: number;
  /** Ground floor included: P+6 has 7 levels. */
  levels: number;
  typical: FloorTemplate;
  top: FloorTemplate;
};

export type Apartment = {
  id: string;
  block: BlockId;
  floor: number;
  position: number;
  template: string;
  rooms: Rooms;
  usableArea: number;
  outdoorArea: number;
  orientation: Compass;
  priceEur: number;
  status: Status;
};
