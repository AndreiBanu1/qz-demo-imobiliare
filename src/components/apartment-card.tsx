import { Link } from "react-router-dom";
import { floorName, formatArea, formatPrice, orientationLabel, roomsLabel } from "@/core/format";
import type { Apartment } from "@/core/types";
import { apartmentPath, viewingPath } from "@/config/pages";
import { copy } from "@/copy";
import { StatusBadge } from "./status";

export const ApartmentFacts = ({ a }: { a: Apartment }) => (
  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
    <div>
      <dt className="text-ink-700">Camere</dt>
      <dd className="font-semibold">{roomsLabel(a.rooms)}</dd>
    </div>
    <div>
      <dt className="text-ink-700">Suprafață utilă</dt>
      <dd className="font-semibold">{formatArea(a.usableArea)}</dd>
    </div>
    <div>
      <dt className="text-ink-700">{a.rooms === 4 ? "Terasă" : "Balcon"}</dt>
      <dd className="font-semibold">{formatArea(a.outdoorArea)}</dd>
    </div>
    <div>
      <dt className="text-ink-700">Etaj</dt>
      <dd className="font-semibold first-letter:uppercase">{floorName(a.floor)}</dd>
    </div>
    <div>
      <dt className="text-ink-700">Orientare</dt>
      <dd className="font-semibold first-letter:uppercase">{orientationLabel(a.orientation)}</dd>
    </div>
    <div>
      <dt className="text-ink-700">Bloc</dt>
      <dd className="font-semibold">{a.block}</dd>
    </div>
  </dl>
);

export const Price = ({ a, large = false }: { a: Apartment; large?: boolean }) => (
  <div>
    <p className={large ? "text-3xl font-semibold" : "text-xl font-semibold"}>{formatPrice(a.priceEur)}</p>
    <p className="text-xs text-ink-700">{copy.prices}</p>
  </div>
);

export function ApartmentCard({ a, headingLevel = 3 }: { a: Apartment; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <article className="card space-y-4 p-4" aria-labelledby={`card-${a.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <H id={`card-${a.id}`} tabIndex={-1} className="text-xl font-semibold">
            Apartament {a.id}
          </H>
          <p className="text-sm text-ink-700">{roomsLabel(a.rooms)}</p>
        </div>
        <StatusBadge status={a.status} />
      </div>
      <ApartmentFacts a={a} />
      <Price a={a} />
      <div className="flex flex-wrap gap-2">
        <Link to={apartmentPath(a.id)} className="btn-ghost">
          Vezi apartamentul
        </Link>
        {a.rooms === 4 && (
          <Link to={`${apartmentPath(a.id)}#vedere-3d`} className="btn-ghost">
            Penthouse-ul în 3D
          </Link>
        )}
        {a.status !== "vandut" && (
          <Link to={viewingPath(a.id)} className="btn-primary">
            Programează o vizionare
          </Link>
        )}
      </div>
    </article>
  );
}
