// /bloc/:bloc and /bloc/:bloc/etaj/:etaj, the 2D path's block and floor pages (spec §6). No JavaScript needed.
import { Link, useParams } from "react-router-dom";
import { floorLabel, floorName, formatArea, formatPrice, parseFloorSlug, roomsLabel, countLabel } from "@/core/format";
import type { BlockId, Status } from "@/core/types";
import { blockById } from "@/data/geometry";
import { apartments, apartmentsOn, floorsOf } from "@/data/inventory";
import { apartmentPath, blockPath, floorPath } from "@/config/pages";
import { copy } from "@/copy";
import { FloorPlanSvg } from "@/components/plans";
import { Legend, StatusBadge } from "@/components/status";
import { PageTitle } from "@/components/chrome";
import NotFound from "./NotFound";

const counts = (list: { status: Status }[]) => ({
  liber: list.filter((a) => a.status === "liber").length,
  rezervat: list.filter((a) => a.status === "rezervat").length,
  vandut: list.filter((a) => a.status === "vandut").length,
});

const Crumbs = ({ items }: { items: { to?: string; label: string }[] }) => (
  <nav aria-label="Unde ești">
    <ol className="flex flex-wrap gap-1">
      {items.map((it, i) => (
        <li key={i} className="flex items-center gap-1">
          {i > 0 && <span aria-hidden="true">›</span>}
          {it.to ? (
            <Link to={it.to} className="link">
              {it.label}
            </Link>
          ) : (
            <span aria-current="page">{it.label}</span>
          )}
        </li>
      ))}
    </ol>
  </nav>
);
export { Crumbs };

export function BlockPage() {
  const { bloc = "" } = useParams();
  const b = blockById(bloc);
  if (!b) return <NotFound />;
  const id = b.id as BlockId;
  const list = apartments.filter((a) => a.block === id);
  const c = counts(list);
  return (
    <>
      <PageTitle kicker={<Crumbs items={[{ to: "/", label: "Ansamblu" }, { label: `Bloc ${id}` }]} />} title={`Bloc ${id}`}>
        <p>
          Parter și {b.levels - 1} etaje, {countLabel(list.length, "apartament", "apartamente")}: {c.liber} libere, {c.rezervat} rezervate și {c.vandut} vândute.
          Pe ultimul etaj sunt două penthouse-uri cu terasă.
        </p>
      </PageTitle>
      <div className="mx-auto max-w-7xl px-4">
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <caption className="sr-only">Etajele blocului {id}, cu apartamentele după disponibilitate</caption>
            <thead className="border-b border-ink-100 text-ink-700">
              <tr>
                <th scope="col" className="p-3 font-semibold">Etaj</th>
                <th scope="col" className="p-3 font-semibold">Libere</th>
                <th scope="col" className="p-3 font-semibold">Rezervate</th>
                <th scope="col" className="p-3 font-semibold">Vândute</th>
              </tr>
            </thead>
            <tbody>
              {[...floorsOf(id)].reverse().map((f) => {
                const fc = counts(apartmentsOn(id, f));
                return (
                  <tr key={f} className="border-b border-ink-50 last:border-0">
                    <th scope="row" className="p-3 font-semibold">
                      <Link to={floorPath(id, f)} className="link first-letter:uppercase">
                        {f === 0 ? "Parter" : `Etajul ${f}`}
                      </Link>
                    </th>
                    <td className="p-3 tabular-nums">{fc.liber}</td>
                    <td className="p-3 tabular-nums">{fc.rezervat}</td>
                    <td className="p-3 tabular-nums">{fc.vandut}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-4">
          <Link to={`/?bloc=${id}`} className="link">
            Vezi blocul {id} pe model
          </Link>
        </p>
      </div>
    </>
  );
}

export function FloorPage() {
  const { bloc = "", etaj = "" } = useParams();
  const b = blockById(bloc);
  const floor = parseFloorSlug(etaj);
  if (!b || floor === null || floor >= b.levels) return <NotFound />;
  const id = b.id as BlockId;
  const list = apartmentsOn(id, floor);
  return (
    <>
      <PageTitle
        kicker={<Crumbs items={[{ to: "/", label: "Ansamblu" }, { to: blockPath(id), label: `Bloc ${id}` }, { label: floor === 0 ? "Parter" : `Etajul ${floor}` }]} />}
        title={`Bloc ${id}, ${floorName(floor)}`}
      >
        <p>Fiecare apartament de pe plan duce la pagina lui, cu planul camerelor și prețul.</p>
      </PageTitle>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="card p-3">
          <div className="mb-2 flex justify-end">
            <Legend />
          </div>
          <FloorPlanSvg block={id} floor={floor} />
        </div>
        <section aria-labelledby="floor-list" className="space-y-3">
          <h2 id="floor-list" className="text-xl font-semibold">
            Apartamentele de pe {floor === 0 ? "parter" : `etajul ${floor}`}
          </h2>
          <ul className="grid gap-2">
            {list.map((a) => (
              <li key={a.id} className="card flex items-center justify-between gap-3 p-3">
                <div>
                  <Link to={apartmentPath(a.id)} className="link font-semibold">
                    {a.id}
                  </Link>
                  <p className="text-sm text-ink-700">
                    {roomsLabel(a.rooms)} · {formatArea(a.usableArea)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-sm font-semibold">{formatPrice(a.priceEur)}</span>
                  <StatusBadge status={a.status} />
                </div>
              </li>
            ))}
          </ul>
          <p className="text-xs text-ink-700">{copy.prices}</p>
          <nav aria-label="Alte etaje" className="flex flex-wrap gap-2 pt-2">
            {floor < b.levels - 1 && (
              <Link to={floorPath(id, floor + 1)} className="btn-ghost">
                Etajul {floorLabel(floor + 1)} ↑
              </Link>
            )}
            {floor > 0 && (
              <Link to={floorPath(id, floor - 1)} className="btn-ghost">
                {floor - 1 === 0 ? "Parter" : `Etajul ${floor - 1}`} ↓
              </Link>
            )}
            <Link to={`/?bloc=${id}&etaj=${etaj}`} className="btn-ghost">
              Vezi pe model
            </Link>
          </nav>
        </section>
      </div>
    </>
  );
}
