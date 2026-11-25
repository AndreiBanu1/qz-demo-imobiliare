// Romanian UI copy (spec §4): „tu” for the reader, „noi” for the developer, comma-below ș ț, quotes „…”.
import { site } from "@/config/site";

export const copy = {
  banner: "Site demonstrativ realizat de Quality Zone",
  invented: `${site.developer} și ${site.project} sunt nume inventate. Proiectul nu există.`,
  prices: "Prețuri ilustrative, fără TVA.",
  noJsFilters: "Filtrele au nevoie de JavaScript. Planurile etajelor și paginile apartamentelor merg și fără.",
  noResults: "Niciun apartament nu se potrivește cu filtrele alese.",
  resetFilters: "Resetează filtrele",
  fallback3d: "Modelul 3D nu poate fi afișat pe acest dispozitiv. Folosește lista sau planurile etajelor.",
  load3d: "Vezi modelul 3D",
  loading3d: "Se încarcă modelul 3D…",
};
