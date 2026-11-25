// Every prerendered route and its head (spec §6). The prerender script writes one HTML file per entry.
import { floorLabel, floorName, floorSlug, formatArea, roomsLabel, statusLabel } from "@/core/format";
import { BLOCKS } from "@/data/geometry";
import { apartments, floorsOf } from "@/data/inventory";
import { site } from "./site";

export type PageMeta = { path: string; title: string; description: string };

const suffix = `${site.project} (demo)`;
const t = (s: string) => `${s} · ${suffix}`;

const staticPages: PageMeta[] = [
  {
    path: "/",
    title: `${site.project}: alege-ți apartamentul pe model · demo Quality Zone`,
    description: "Proiect rezidențial inventat, cu un model 3D al blocurilor: alegi blocul, etajul și apartamentul și vezi ce e liber. Site demonstrativ realizat de Quality Zone.",
  },
  { path: "/apartamente", title: t("Toate apartamentele"), description: "Lista apartamentelor din proiectul demonstrativ Dealul Teilor, cu filtre după camere, suprafață, preț, etaj și disponibilitate." },
  { path: "/vizionare", title: t("Programează o vizionare"), description: "Formular demonstrativ pentru programarea unei vizionări. Cererea se păstrează 30 de zile și nu ajunge la nicio echipă de vânzări." },
  { path: "/despre-demo", title: t("Despre acest demo"), description: "Ce e inventat, ce e real și cum a fost testat site-ul demonstrativ Dealul Teilor, realizat de Quality Zone." },
  { path: "/confidentialitate", title: t("Confidențialitate"), description: "Ce se întâmplă cu datele scrise în formularul demonstrativ Dealul Teilor." },
];

const blockPages: PageMeta[] = BLOCKS.map((b) => ({
  path: `/bloc/${b.id}`,
  title: t(`Bloc ${b.id}`),
  description: `Etajele blocului ${b.id} din proiectul demonstrativ Dealul Teilor, cu apartamentele libere, rezervate și vândute.`,
}));

const floorPages: PageMeta[] = BLOCKS.flatMap((b) =>
  floorsOf(b.id).map((f) => ({
    path: `/bloc/${b.id}/etaj/${floorSlug(f)}`,
    title: t(`Bloc ${b.id}, ${floorName(f)}`),
    description: `Planul etajului ${floorLabel(f)} din blocul ${b.id}, cu disponibilitatea fiecărui apartament. Proiect demonstrativ.`,
  })),
);

const apartmentPages: PageMeta[] = apartments.map((a) => ({
  path: `/apartamente/${a.id}`,
  title: t(`${a.id} · ${roomsLabel(a.rooms)}`),
  description: `Apartament ${a.id}: ${roomsLabel(a.rooms).toLowerCase()}, ${formatArea(a.usableArea)}, ${floorName(a.floor)}, ${statusLabel(a.status).toLowerCase()}. Proiect demonstrativ, prețuri ilustrative.`,
}));

export const pages: PageMeta[] = [...staticPages, ...blockPages, ...floorPages, ...apartmentPages];

export const notFoundPage: PageMeta = { path: "/404", title: t("Pagina nu există"), description: "Pagina căutată nu există." };

const byPath = new Map(pages.map((p) => [p.path, p] as const));
export const pageFor = (pathname: string): PageMeta => {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return byPath.get(clean) ?? notFoundPage;
};

export const apartmentPath = (id: string) => `/apartamente/${id}`;
export const floorPath = (block: string, floor: number) => `/bloc/${block}/etaj/${floorSlug(floor)}`;
export const blockPath = (block: string) => `/bloc/${block}`;
export const viewingPath = (id?: string) => (id ? `/vizionare?apartament=${id}` : "/vizionare");
