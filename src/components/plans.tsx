// SVG plans drawn from the same rectangles as the 3D model (spec §5.2). Plain links: they work without JavaScript.
import { useId, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { bounds, polygonArea } from "@/core/geometry";
import { floorName, formatArea, orientationLabel, roomsLabel, statusLabel } from "@/core/format";
import type { Apartment, BlockDef, BlockId, Polygon, Room } from "@/core/types";
import { blockById, floorTemplate } from "@/data/geometry";
import { apartmentsOn, templateFor } from "@/data/inventory";
import { apartmentPath } from "@/config/pages";
import { STATUS_FILL, STATUS_STROKE } from "./status";

const pts = (p: Polygon) => p.map(([x, y]) => `${x},${y}`).join(" ");
const center = (p: Polygon): [number, number] => {
  const b = bounds(p);
  return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
};

// The visible text (id, rooms, status) comes first, in the same order, so the accessible name contains it (WCAG 2.5.3).
export const apartmentAriaLabel = (a: Apartment) =>
  `${a.id}, ${roomsLabel(a.rooms).toLowerCase()}, ${statusLabel(a.status).toLowerCase()}, ${formatArea(a.usableArea)}`;

/** North arrow: the plan's "up" is the block's front, which faces north only when the block isn't rotated. */
const NorthArrow = ({ block, x, y }: { block: BlockDef; x: number; y: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${-block.rotationDeg})`} aria-hidden="true">
    <circle r="1.1" fill="#fff" stroke="#b3c3dd" strokeWidth="0.08" />
    <path d="M0,-0.85 L0.4,0.5 L0,0.25 L-0.4,0.5 Z" fill="#22395e" />
    <text y="-1.35" textAnchor="middle" fontSize="0.7" fontWeight="700" fill="#22395e" transform={`rotate(${block.rotationDeg} 0 -1.35)`}>
      N
    </text>
  </g>
);

type FloorPlanProps = {
  block: BlockId;
  floor: number;
  /** Ids that match the active filters; the rest are drawn faded. Undefined means all match. */
  matches?: Set<string>;
  highlight?: string | null;
  /** In the explorer: picking an apartment selects it instead of following the link. */
  onPick?: (id: string) => void;
  className?: string;
};

export function FloorPlanSvg({ block, floor, matches, highlight, onPick, className = "" }: FloorPlanProps) {
  const uid = useId().replace(/:/g, "");
  const b = blockById(block)!;
  const tmpl = floorTemplate(b, floor);
  const apts = apartmentsOn(block, floor);
  const pad = 2.2;
  const vb = `${-pad} ${-pad - 0.4} ${b.width + 2 * pad} ${b.depth + 2 * pad + 0.4}`;
  const click = (id: string) => (e: MouseEvent) => {
    if (!onPick || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onPick(id);
  };
  return (
    <svg viewBox={vb} role="group" aria-label={`Planul blocului ${block}, ${floorName(floor)}`} className={`h-auto w-full ${className}`}>
      <defs>
        <pattern id={`hatch-${uid}`} width="0.6" height="0.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="0.6" height="0.6" fill={STATUS_FILL.vandut} />
          <line x1="0" y1="0" x2="0" y2="0.6" stroke="#52525b" strokeWidth="0.14" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={b.width} height={b.depth} fill="#eef2f8" stroke="#b3c3dd" strokeWidth="0.08" />
      {tmpl.apartments.map((t, i) => {
        const a = apts[i];
        const matched = !matches || matches.has(a.id);
        const out = t.parts.find((p) => p.kind === "balcon" || p.kind === "terasa")!;
        const fp = bounds(t.footprint);
        const [cx, cy] = center(t.footprint);
        const isHi = highlight === a.id;
        const fill = !matched ? "#ffffff" : a.status === "vandut" ? `url(#hatch-${uid})` : STATUS_FILL[a.status];
        return (
          <Link key={a.id} to={apartmentPath(a.id)} aria-label={apartmentAriaLabel(a)} onClick={click(a.id)} data-apartment={a.id}>
            <polygon points={pts(out.polygon)} fill={matched ? "#d9e1ee" : "#f6f7fa"} stroke="#b3c3dd" strokeWidth="0.06" />
            <rect
              className="apt"
              x={fp.x0}
              y={fp.y0}
              width={fp.x1 - fp.x0}
              height={fp.y1 - fp.y0}
              fill={fill}
              stroke={isHi ? "#121f34" : matched ? STATUS_STROKE[a.status] : "#b3c3dd"}
              strokeWidth={isHi ? 0.4 : 0.1}
              strokeDasharray={matched ? undefined : "0.4 0.3"}
            />
            {/* One <text> with spaced lines, so the visible words read as "B-4-03 2 camere Liber", the start of the
                link's aria-label (WCAG 2.5.3, axe label-content-name-mismatch). */}
            <text pointerEvents="none" fill={matched ? "#121f34" : "#5b6b85"} textAnchor="middle" fontSize="0.62">
              <tspan x={cx} y={cy - 0.5} fontSize="0.9" fontWeight="700">
                {a.id}
              </tspan>{" "}
              <tspan x={cx} y={cy + 0.55}>
                {roomsLabel(a.rooms).toLowerCase()}
              </tspan>{" "}
              <tspan x={cx} y={cy + 1.45} fontWeight="600">
                {statusLabel(a.status)}
              </tspan>
            </text>
          </Link>
        );
      })}
      <NorthArrow block={b} x={b.width + pad - 1.15} y={-pad + 0.75} />
    </svg>
  );
}

const SHORT: Record<Room["kind"], string> = { living: "Living", dormitor: "Dormitor", baie: "Baie", hol: "Hol", balcon: "Balcon", terasa: "Terasă" };

export function ApartmentPlanSvg({ apartment }: { apartment: Apartment }) {
  const t = templateFor(apartment);
  const b = blockById(apartment.block)!;
  const all = bounds(t.parts.flatMap((p) => p.polygon));
  const pad = 1.6;
  const vb = `${all.x0 - pad} ${all.y0 - pad} ${all.x1 - all.x0 + 2 * pad} ${all.y1 - all.y0 + 2 * pad}`;
  return (
    <svg
      viewBox={vb}
      role="img"
      aria-label={`Planul apartamentului ${apartment.id}: ${t.parts.map((p) => `${p.name} ${formatArea(polygonArea(p.polygon))}`).join(", ")}. Fațada principală spre ${orientationLabel(apartment.orientation)}.`}
      className="h-auto w-full"
    >
      {t.parts.map((p, i) => {
        const r = bounds(p.polygon);
        const [cx, cy] = center(p.polygon);
        const outdoor = p.kind === "balcon" || p.kind === "terasa";
        const narrow = r.x1 - r.x0 < 2.2;
        return (
          <g key={i}>
            <rect x={r.x0} y={r.y0} width={r.x1 - r.x0} height={r.y1 - r.y0} fill={outdoor ? "#eef2f8" : p.kind === "baie" ? "#e0f2fe" : "#ffffff"} stroke="#22395e" strokeWidth={outdoor ? 0.06 : 0.12} strokeDasharray={outdoor ? "0.3 0.2" : undefined} />
            <g textAnchor="middle" fill="#121f34" transform={narrow && r.y1 - r.y0 > 3 ? `rotate(-90 ${cx} ${cy})` : undefined}>
              <text x={cx} y={cy - 0.15} fontSize="0.55" fontWeight="600">
                {SHORT[p.kind]}
              </text>
              <text x={cx} y={cy + 0.55} fontSize="0.48">
                {formatArea(polygonArea(p.polygon))}
              </text>
            </g>
          </g>
        );
      })}
      <NorthArrow block={b} x={all.x1 + pad - 1.15} y={all.y0 - pad + 1.25} />
    </svg>
  );
}
