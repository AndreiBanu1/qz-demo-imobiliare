import { useMemo } from "react";
import { Link } from "react-router-dom";
import { filterApartments, serializeFilters, DEFAULT_FILTERS } from "@/core/filters";
import { countLabel, formatArea, formatPrice, roomsLabel } from "@/core/format";
import type { Rooms } from "@/core/types";
import { apartments } from "@/data/inventory";
import { useFilters, useScene } from "@/hooks/use-url-state";
import { site } from "@/config/site";
import { copy } from "@/copy";
import ExplorerShell from "@/components/ExplorerShell";
import { FiltersForm, NoResults, ResultCards, ResultsCount } from "@/components/filters";
import { InventedNotice } from "@/components/chrome";

const free = apartments.filter((a) => a.status === "liber").length;

// Everything on this page that states a number is computed from the inventory (spec §4).
const types = ([1, 2, 3, 4] as Rooms[]).map((r) => {
  const list = apartments.filter((a) => a.rooms === r);
  const areas = list.map((a) => a.usableArea);
  const freeList = list.filter((a) => a.status === "liber");
  return {
    rooms: r,
    count: list.length,
    minArea: Math.min(...areas),
    maxArea: Math.max(...areas),
    fromPrice: freeList.length ? Math.min(...freeList.map((a) => a.priceEur)) : null,
  };
});

export default function Explorer() {
  const [filters, setFilters] = useFilters();
  const [, dispatch] = useScene();
  const results = useMemo(() => filterApartments(apartments, filters), [filters]);
  const matches = useMemo(() => new Set(results.map((a) => a.id)), [results]);
  const listLink = `/apartamente${serializeFilters(filters).toString() ? `?${serializeFilters(filters)}` : ""}`;

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pb-4 pt-6">
        <h1 className="text-3xl font-semibold text-ink-900 md:text-5xl">{site.project}</h1>
        <p className="mt-2 max-w-2xl text-ink-800 md:text-lg">
          Trei blocuri și {apartments.length} de apartamente în {site.city}. Alege blocul, apoi etajul, și vezi pe loc ce e liber: acum sunt{" "}
          {countLabel(free, "apartament liber", "apartamente libere")}.
        </p>
        <InventedNotice className="mt-2" />
      </div>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ExplorerShell matches={matches} />
        <section aria-labelledby="filters-title" className="space-y-4">
          <h2 id="filters-title" className="text-2xl font-semibold">
            Filtre
          </h2>
          <FiltersForm filters={filters} onChange={setFilters} idPrefix="explorer" />
          <ResultsCount n={results.length} />
          {results.length === 0 ? (
            <NoResults onReset={() => setFilters(DEFAULT_FILTERS)} />
          ) : (
            <>
              <ResultCards
                items={results}
                limit={6}
                onShow={(id) => {
                  dispatch({ type: "apartment", id });
                  // On phones the card sits far above the results; bring it into view and move focus to it.
                  requestAnimationFrame(() => {
                    const h = document.getElementById(`card-${id}`);
                    h?.scrollIntoView({ block: "center" });
                    h?.focus({ preventScroll: true });
                  });
                }}
              />
              <Link to={listLink} className="btn-ghost w-full">
                Vezi toate în listă
              </Link>
            </>
          )}
        </section>
      </div>

      <section aria-labelledby="project-title" className="mx-auto mt-16 max-w-7xl px-4">
        <h2 id="project-title" className="text-3xl font-semibold">
          Despre proiect
        </h2>
        <p className="mt-3 max-w-3xl text-ink-800">
          Blocurile A și C au parter și șase etaje, iar blocul B are parter și opt etaje. Pe ultimul etaj al fiecărui bloc sunt două
          penthouse-uri retrase de la fațadă, cu terasă. Fiecare apartament are balcon sau terasă.
        </p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {types.map((t) => (
            <li key={t.rooms} className="card p-4">
              <h3 className="text-lg font-semibold">{roomsLabel(t.rooms)}</h3>
              <p className="mt-1 text-sm text-ink-800">
                {countLabel(t.count, "apartament", "apartamente")}, {t.minArea === t.maxArea ? formatArea(t.minArea) : `${formatArea(t.minArea)} – ${formatArea(t.maxArea)}`}
              </p>
              <p className="mt-2 text-sm font-semibold">{t.fromPrice ? `de la ${formatPrice(t.fromPrice)}` : "Toate vândute sau rezervate"}</p>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-ink-700">{copy.prices}</p>
      </section>

      <section aria-labelledby="steps-title" className="mx-auto mt-16 max-w-7xl px-4">
        <h2 id="steps-title" className="text-3xl font-semibold">
          Cum alegi un apartament
        </h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["Alege blocul", "Pe model sau cu butoanele de sub el. Fiecare bloc arată câte apartamente se potrivesc cu filtrele tale."],
            ["Alege etajul", "Vezi planul etajului, cu fiecare apartament colorat după disponibilitate: liber, rezervat sau vândut."],
            ["Programează o vizionare", "Deschide apartamentul, vezi planul cu fiecare cameră și alege o zi și o oră pentru vizionare."],
          ].map(([title, text], i) => (
            <li key={title} className="card p-5">
              <p className="font-display text-3xl text-ink-600" aria-hidden="true">
                {i + 1}
              </p>
              <h3 className="mt-2 text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-ink-800">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
