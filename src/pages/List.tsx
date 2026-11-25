import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { DEFAULT_FILTERS, filterApartments } from "@/core/filters";
import { floorLabel, formatArea, formatPrice, orientationLabel, roomsLabel } from "@/core/format";
import type { Apartment } from "@/core/types";
import { apartments } from "@/data/inventory";
import { useFilters, useHydrated } from "@/hooks/use-url-state";
import { apartmentPath, blockPath } from "@/config/pages";
import { copy } from "@/copy";
import { FiltersForm, NoResults, ResultsCount } from "@/components/filters";
import { StatusBadge } from "@/components/status";
import { PageTitle } from "@/components/chrome";

type SortKey = "pret" | "suprafata" | "etaj";
const SORTS: { key: SortKey; label: string; by: (a: Apartment) => number }[] = [
  { key: "pret", label: "Preț", by: (a) => a.priceEur },
  { key: "suprafata", label: "Suprafață", by: (a) => a.usableArea },
  { key: "etaj", label: "Etaj", by: (a) => a.floor },
];

export default function List() {
  const [filters, setFilters] = useFilters();
  const [sp, setSp] = useSearchParams();
  const hydrated = useHydrated();
  const sortParam = hydrated ? sp.get("ordine") : null;
  const sort = SORTS.find((s) => s.key === sortParam) ?? null;
  const results = useMemo(() => {
    const list = filterApartments(apartments, filters);
    return sort ? [...list].sort((a, b) => sort.by(a) - sort.by(b) || a.id.localeCompare(b.id)) : list;
  }, [filters, sort]);

  const setSort = (key: SortKey | null) =>
    setSp(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (key) next.set("ordine", key);
        else next.delete("ordine");
        return next;
      },
      { replace: true, preventScrollReset: true },
    );

  return (
    <>
      <PageTitle title="Toate apartamentele">
        <p>
          Aceleași apartamente ca pe model, ca listă. Poți să le filtrezi, să le ordonezi și să deschizi planul fiecăruia. Planurile pe etaje sunt
          în paginile blocurilor: <Link to={blockPath("A")} className="link">A</Link>, <Link to={blockPath("B")} className="link">B</Link> și{" "}
          <Link to={blockPath("C")} className="link">C</Link>.
        </p>
      </PageTitle>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <section aria-labelledby="list-filters">
          <h2 id="list-filters" className="mb-4 text-2xl font-semibold">
            Filtre
          </h2>
          <FiltersForm filters={filters} onChange={setFilters} idPrefix="list" />
        </section>
        <section aria-labelledby="list-results" className="min-w-0 space-y-4">
          <h2 id="list-results" className="sr-only">
            Rezultate
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ResultsCount n={results.length} />
            <div role="group" aria-label="Ordonează după" className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-ink-700">Ordonează:</span>
              {SORTS.map((s) => (
                <button key={s.key} type="button" className="chip" aria-pressed={sort?.key === s.key} onClick={() => setSort(sort?.key === s.key ? null : s.key)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          {results.length === 0 ? (
            <NoResults onReset={() => setFilters(DEFAULT_FILTERS)} />
          ) : (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <caption className="sr-only">
                  Apartamente{sort ? `, ordonate după ${sort.label.toLowerCase()}` : ""}. {copy.prices}
                </caption>
                <thead className="border-b border-ink-100 text-ink-700">
                  <tr>
                    <th scope="col" className="p-3 font-semibold">Apartament</th>
                    <th scope="col" className="p-3 font-semibold">Camere</th>
                    <th scope="col" className="p-3 font-semibold">Suprafață</th>
                    <th scope="col" className="p-3 font-semibold">Etaj</th>
                    <th scope="col" className="p-3 font-semibold">Orientare</th>
                    <th scope="col" className="p-3 text-right font-semibold">Preț</th>
                    <th scope="col" className="p-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((a) => (
                    <tr key={a.id} className="border-b border-ink-50 last:border-0">
                      <th scope="row" className="p-3 font-semibold">
                        <Link to={apartmentPath(a.id)} className="link">
                          {a.id}
                        </Link>
                      </th>
                      <td className="p-3">{roomsLabel(a.rooms)}</td>
                      <td className="p-3 tabular-nums">{formatArea(a.usableArea)}</td>
                      <td className="p-3">{floorLabel(a.floor)}</td>
                      <td className="p-3 first-letter:uppercase">{orientationLabel(a.orientation)}</td>
                      <td className="p-3 text-right tabular-nums">{formatPrice(a.priceEur)}</td>
                      <td className="p-3">
                        <StatusBadge status={a.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-ink-700">{copy.prices}</p>
        </section>
      </div>
    </>
  );
}
