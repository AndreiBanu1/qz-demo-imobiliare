import { isBookable } from "@/core/viewing-schema";

/** `?apartament=B-4-03` pre-fills the form; an unknown or sold id is ignored (spec §9.1). */
export function prefillApartment(sp: URLSearchParams): string | null {
  const id = sp.get("apartament");
  return id && isBookable(id) ? id : null;
}
