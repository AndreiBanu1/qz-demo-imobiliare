// The viewing-request form's rules (spec §9.1), shared by the browser and the Pages Function.
// Relative imports only: the Pages Function bundler doesn't know the "@" alias.
import { z } from "zod";
import { apartmentById } from "../data/inventory";

export const SLOTS = ["10-12", "12-14", "14-16", "16-18"] as const;
export type Slot = (typeof SLOTS)[number];
export const slotLabel = (s: Slot) => s.replace("-", "–");
export const DAYS_AHEAD = 14;

const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" });

/** "YYYY-MM-DD" in Bucharest. */
export const bucharestDate = (now: Date): string => ymd.format(now);

/** The next 14 calendar days after today (Bucharest), without Sundays. */
export function availableDays(now: Date): string[] {
  const [y, m, d] = bucharestDate(now).split("-").map(Number);
  const out: string[] = [];
  for (let i = 1; i <= DAYS_AHEAD; i++) {
    const day = new Date(Date.UTC(y, m - 1, d + i));
    if (day.getUTCDay() === 0) continue;
    out.push(day.toISOString().slice(0, 10));
  }
  return out;
}

const DAY_NAMES = ["duminică", "luni", "marți", "miercuri", "joi", "vineri", "sâmbătă"];
const MONTHS = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
/** "2026-11-30" → "luni, 30 noiembrie" */
export function dayLabel(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${DAY_NAMES[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** An apartment someone can ask to see: it exists and isn't sold. */
export const isBookable = (id: string): boolean => {
  const a = apartmentById(id);
  return !!a && a.status !== "vandut";
};

export const MESSAGES = {
  apartament: "Alege apartamentul pe care vrei să-l vezi.",
  prenume: "Scrie-ți prenumele (2–40 de caractere).",
  email: "Scrie o adresă de email validă, de exemplu ana@exemplu.ro.",
  zi: "Alege o zi din următoarele două săptămâni.",
  interval: "Alege un interval orar.",
  mesaj: "Mesajul poate avea cel mult 500 de caractere.",
  acord: "Bifează acordul ca să putem păstra cererea.",
} as const;

export function viewingSchema(now: Date) {
  const days = new Set(availableDays(now));
  return z.object({
    apartament: z.string().refine(isBookable, MESSAGES.apartament),
    prenume: z.string().trim().min(2, MESSAGES.prenume).max(40, MESSAGES.prenume),
    email: z.string().trim().max(120, MESSAGES.email).email(MESSAGES.email),
    zi: z.string().refine((d) => days.has(d), MESSAGES.zi),
    interval: z.enum(SLOTS, { errorMap: () => ({ message: MESSAGES.interval }) }),
    mesaj: z.string().trim().max(500, MESSAGES.mesaj).optional().default(""),
    acord: z.literal("da", { errorMap: () => ({ message: MESSAGES.acord }) }),
  });
}

export type Viewing = z.infer<ReturnType<typeof viewingSchema>>;

export const FIELD_NAMES = ["apartament", "prenume", "email", "zi", "interval", "mesaj", "acord"] as const;
