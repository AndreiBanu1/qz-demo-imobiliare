import { Link, useParams } from "react-router-dom";
import { polygonArea } from "@/core/geometry";
import { formatArea, orientationLabel, roomsLabel } from "@/core/format";
import { apartmentById, apartments, templateFor } from "@/data/inventory";
import { blockPath, floorPath, viewingPath } from "@/config/pages";
import { ApartmentFacts, Price } from "@/components/apartment-card";
import { ApartmentPlanSvg } from "@/components/plans";
import { StatusBadge } from "@/components/status";
import { PageTitle } from "@/components/chrome";
import { ResultCards } from "@/components/filters";
import UnitShell from "@/components/UnitShell";
import { Crumbs } from "./Building";
import NotFound from "./NotFound";

export default function ApartmentPage() {
  const { id = "" } = useParams();
  const a = apartmentById(id);
  if (!a) return <NotFound />;
  const t = templateFor(a);
  const similar = apartments
    .filter((x) => x.id !== a.id && x.rooms === a.rooms && x.status === "liber")
    .sort((x, y) => Math.abs(x.usableArea - a.usableArea) - Math.abs(y.usableArea - a.usableArea) || x.id.localeCompare(y.id))
    .slice(0, 3);
  const floorText = a.floor === 0 ? "Parter" : `Etajul ${a.floor}`;
  return (
    <>
      <PageTitle
        kicker={
          <Crumbs
            items={[
              { to: "/", label: "Ansamblu" },
              { to: blockPath(a.block), label: `Bloc ${a.block}` },
              { to: floorPath(a.block, a.floor), label: floorText },
              { label: a.id },
            ]}
          />
        }
        title={`Apartament ${a.id}`}
      >
        <p className="flex flex-wrap items-center gap-3">
          <span>{roomsLabel(a.rooms)}</span>
          <StatusBadge status={a.status} />
        </p>
      </PageTitle>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <figure className="card p-4">
            <ApartmentPlanSvg apartment={a} />
            <figcaption className="mt-2 text-sm text-ink-700">
              Plan orientativ. Fațada principală e spre {orientationLabel(a.orientation)}.
            </figcaption>
          </figure>
          {a.rooms === 4 && (
            <section id="vedere-3d" aria-labelledby="unit3d-title" className="scroll-mt-6">
              <h2 id="unit3d-title" className="mb-1 text-2xl font-semibold">
                Penthouse-ul în 3D
              </h2>
              <p className="mb-3 text-sm text-ink-700">Mobilierul e orientativ, ca să arate cum se pot folosi camerele.</p>
              <UnitShell a={a} />
            </section>
          )}
          <section aria-labelledby="rooms-title">
            <h2 id="rooms-title" className="mb-3 text-2xl font-semibold">
              Camerele
            </h2>
            <div className="card overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Suprafața fiecărei camere din apartamentul {a.id}</caption>
                <thead className="border-b border-ink-100 text-ink-700">
                  <tr>
                    <th scope="col" className="p-3 font-semibold">Cameră</th>
                    <th scope="col" className="p-3 text-right font-semibold">Suprafață</th>
                  </tr>
                </thead>
                <tbody>
                  {t.parts.map((p, i) => (
                    <tr key={i} className="border-b border-ink-50">
                      <th scope="row" className="p-3 font-normal">{p.name}</th>
                      <td className="p-3 text-right tabular-nums">{formatArea(polygonArea(p.polygon))}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-ink-100">
                    <th scope="row" className="p-3">Suprafață utilă</th>
                    <td className="p-3 text-right font-semibold tabular-nums">{formatArea(a.usableArea)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </div>
        <aside aria-labelledby="summary-title" className="space-y-4">
          <div className="card space-y-4 p-5">
            <h2 id="summary-title" className="text-xl font-semibold">
              Pe scurt
            </h2>
            <ApartmentFacts a={a} />
            <Price a={a} large />
            {a.status === "vandut" ? (
              <p className="rounded-lg bg-vandut-soft p-3 text-sm font-semibold text-vandut-text">Vândut. Vezi mai jos apartamente asemănătoare libere.</p>
            ) : (
              <Link to={viewingPath(a.id)} className="btn-primary w-full">
                Programează o vizionare
              </Link>
            )}
            <Link to={`/?ap=${a.id}`} className="btn-ghost w-full">
              Vezi pe model
            </Link>
          </div>
          {similar.length > 0 && (
            <section aria-labelledby="similar-title" className="space-y-2">
              <h2 id="similar-title" className="text-lg font-semibold">
                Asemănătoare, libere
              </h2>
              <ResultCards items={similar} />
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
