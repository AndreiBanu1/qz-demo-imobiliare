// The filter form and the results list (spec §8), used by the explorer and the list page.
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ALL_STATUSES, DEFAULT_FILTERS, isDefault, type Filters, type Range } from "@/core/filters";
import { countLabel, floorLabel, formatArea, formatPrice, roomsLabel, statusLabel } from "@/core/format";
import type { Apartment, BlockId, Rooms, Status } from "@/core/types";
import { apartmentPath } from "@/config/pages";
import { copy } from "@/copy";
import { StatusBadge } from "./status";

const ROOM_OPTIONS: { value: Rooms; label: string }[] = [
  { value: 1, label: "Garsonieră" },
  { value: 2, label: "2 camere" },
  { value: 3, label: "3 camere" },
  { value: 4, label: "Penthouse" },
];
const BLOCK_OPTIONS: BlockId[] = ["A", "B", "C"];
const FLOOR_OPTIONS = Array.from({ length: 9 }, (_, i) => i);

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

const Group = ({ legend, children }: { legend: string; children: ReactNode }) => (
  <fieldset className="min-w-0">
    <legend className="label">{legend}</legend>
    {children}
  </fieldset>
);

// Each check is a real checkbox with a visible label, styled as a chip; the box itself stays for screen readers.
const Check = ({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: ReactNode }) => (
  <label className="relative inline-flex cursor-pointer">
    <input type="checkbox" className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0" checked={checked} onChange={onChange} />
    <span className="chip peer-checked:border-ink-800 peer-checked:bg-ink-800 peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink-600">
      {children}
    </span>
  </label>
);

/** A number field that keeps what's typed and reports a number (or nothing) upwards. */
function NumberField({ id, label, value, onChange, step }: { id: string; label: string; value: number | null; onChange: (n: number | null) => void; step: number }) {
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => {
    setText((t) => (Number(t) === value || (t === "" && value === null) ? t : value === null ? "" : String(value)));
  }, [value]);
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-ink-700">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        step={step}
        className="input"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = e.target.value === "" ? null : Number(e.target.value);
          if (n === null || (Number.isFinite(n) && n >= 0)) onChange(n);
        }}
      />
    </div>
  );
}

const RangeFields = ({ id, unit, range, onChange, step }: { id: string; unit: string; range: Range; onChange: (r: Range) => void; step: number }) => (
  <div className="flex gap-2">
    <NumberField id={`${id}-min`} label={`De la (${unit})`} value={range.min} step={step} onChange={(min) => onChange({ ...range, min })} />
    <NumberField id={`${id}-max`} label={`Până la (${unit})`} value={range.max} step={step} onChange={(max) => onChange({ ...range, max })} />
  </div>
);

const FloorSelect = ({ id, label, value, onChange }: { id: string; label: string; value: number | null; onChange: (n: number | null) => void }) => (
  <div className="min-w-0 flex-1">
    <label htmlFor={id} className="mb-1 block text-xs font-medium text-ink-700">
      {label}
    </label>
    <select id={id} className="input" value={value === null ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}>
      <option value="">Oricare</option>
      {FLOOR_OPTIONS.map((f) => (
        <option key={f} value={f}>
          {f === 0 ? "Parter" : `Etajul ${f}`}
        </option>
      ))}
    </select>
  </div>
);

export function FiltersForm({ filters, onChange, idPrefix = "f" }: { filters: Filters; onChange: (f: Filters) => void; idPrefix?: string }) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  return (
    <form aria-label="Filtre" className="space-y-5" onSubmit={(e) => e.preventDefault()}>
      <noscript>
        <p className="rounded-lg bg-rezervat-soft p-3 text-sm text-rezervat-text">{copy.noJsFilters}</p>
      </noscript>
      <Group legend="Camere">
        <div className="flex flex-wrap gap-2">
          {ROOM_OPTIONS.map((o) => (
            <Check key={o.value} checked={filters.rooms.includes(o.value)} onChange={() => set({ rooms: toggle(filters.rooms, o.value) })}>
              {o.label}
            </Check>
          ))}
        </div>
      </Group>
      <Group legend="Disponibilitate">
        <div className="flex flex-wrap gap-2">
          {ALL_STATUSES.map((s: Status) => (
            <Check key={s} checked={filters.status.includes(s)} onChange={() => set({ status: toggle(filters.status, s) })}>
              {statusLabel(s)}
            </Check>
          ))}
        </div>
      </Group>
      <Group legend="Bloc">
        <div className="flex flex-wrap gap-2">
          {BLOCK_OPTIONS.map((b) => (
            <Check key={b} checked={filters.blocks.includes(b)} onChange={() => set({ blocks: toggle(filters.blocks, b) })}>
              Bloc {b}
            </Check>
          ))}
        </div>
      </Group>
      <Group legend="Suprafață utilă">
        <RangeFields id={`${idPrefix}-suprafata`} unit="m²" range={filters.area} step={5} onChange={(area) => set({ area })} />
      </Group>
      <Group legend="Preț">
        <RangeFields id={`${idPrefix}-pret`} unit="€" range={filters.price} step={5000} onChange={(price) => set({ price })} />
      </Group>
      <Group legend="Etaj">
        <div className="flex gap-2">
          <FloorSelect id={`${idPrefix}-etaj-min`} label="De la" value={filters.floor.min} onChange={(min) => set({ floor: { ...filters.floor, min } })} />
          <FloorSelect id={`${idPrefix}-etaj-max`} label="Până la" value={filters.floor.max} onChange={(max) => set({ floor: { ...filters.floor, max } })} />
        </div>
      </Group>
      <button type="button" className="btn-ghost" disabled={isDefault(filters)} onClick={() => onChange(DEFAULT_FILTERS)}>
        {copy.resetFilters}
      </button>
    </form>
  );
}

export const ResultsCount = ({ n, id }: { n: number; id?: string }) => (
  <p id={id} aria-live="polite" className="font-semibold text-ink-900">
    {n === 1 ? "1 apartament găsit" : `${countLabel(n, "apartament", "apartamente")} găsite`}
  </p>
);

export function NoResults({ onReset }: { onReset: () => void }) {
  return (
    <div className="card p-4 text-ink-800">
      <p>{copy.noResults}</p>
      <button type="button" className="btn-ghost mt-3" onClick={onReset}>
        {copy.resetFilters}
      </button>
    </div>
  );
}

/** Compact cards for the explorer's side column. */
export function ResultCards({ items, limit, onShow }: { items: Apartment[]; limit?: number; onShow?: (id: string) => void }) {
  const shown = limit ? items.slice(0, limit) : items;
  return (
    <ul className="grid gap-2">
      {shown.map((a) => (
        <li key={a.id} className="card flex items-center justify-between gap-3 p-3">
          <div className="min-w-0">
            <Link to={apartmentPath(a.id)} className="link font-semibold">
              {a.id}
            </Link>
            <p className="text-sm text-ink-700">
              {roomsLabel(a.rooms)} · {formatArea(a.usableArea)} · etaj {floorLabel(a.floor)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="flex flex-col items-end gap-1">
              <span className="text-sm font-semibold">{formatPrice(a.priceEur)}</span>
              <StatusBadge status={a.status} />
            </div>
            {onShow && (
              <button type="button" className="chip px-3 text-xs" aria-label={`Arată ${a.id} pe plan`} onClick={() => onShow(a.id)}>
                Arată
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
