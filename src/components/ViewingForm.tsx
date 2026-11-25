// The viewing-request form (spec §9). Validated with the same zod schema as the Pages Function.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Link, useSearchParams } from "react-router-dom";
import { availableDays, dayLabel, MESSAGES, SLOTS, slotLabel, viewingSchema, type Viewing } from "@/core/viewing-schema";
import { floorName, formatArea, roomsLabel, statusLabel } from "@/core/format";
import { apartmentById, apartments } from "@/data/inventory";
import { useHydrated } from "@/hooks/use-url-state";
import { prefillApartment } from "@/lib/prefill";
import { apartmentPath } from "@/config/pages";
import Turnstile from "./Turnstile";

type Values = { apartament: string; prenume: string; email: string; zi: string; interval: string; mesaj: string; acord: boolean };
type Field = keyof Values;
type Errors = Partial<Record<Field, string>>;
type ServerCode = "invalid" | "turnstile" | "limit" | "other" | "turnstile-load";
type Status = { kind: "idle" } | { kind: "sending" } | { kind: "error"; code: ServerCode } | { kind: "sent"; data: Viewing };

const EMPTY: Values = { apartament: "", prenume: "", email: "", zi: "", interval: "", mesaj: "", acord: false };
const ORDER: Field[] = ["apartament", "prenume", "email", "zi", "interval", "mesaj", "acord"];

export const SERVER_MESSAGES: Record<ServerCode, string> = {
  invalid: "Verifică câmpurile marcate.",
  turnstile: "Nu am putut verifica că nu ești un robot. Încearcă din nou.",
  limit: "Formularul demonstrativ a primit prea multe cereri azi. Încearcă mâine.",
  other: "Cererea nu a putut fi trimisă. Încearcă din nou.",
  "turnstile-load": "Verificarea anti-robot nu s-a putut încărca. Verifică conexiunea și reîncarcă pagina.",
};

const bookable = apartments.filter((a) => a.status !== "vandut");

async function send(body: FormData): Promise<"ok" | ServerCode> {
  let res: Response;
  try {
    res = await fetch("/api/vizionare", { method: "POST", body });
  } catch {
    return "other";
  }
  if (res.ok) return "ok";
  if (res.status === 403) return "turnstile";
  if (res.status === 422) return "invalid";
  if (res.status === 429 || res.status === 503) return "limit";
  return "other";
}

const FieldShell = ({ id, label, hint, error, children }: { id: string; label: ReactNode; hint?: string; error?: string; children: ReactNode }) => (
  <div>
    <label htmlFor={id} className="label">
      {label}
    </label>
    {hint && (
      <p id={`${id}-hint`} className="mb-1 text-sm text-ink-700">
        {hint}
      </p>
    )}
    {children}
    {error && (
      <p id={`${id}-error`} className="mt-1 text-sm font-medium text-red-800">
        {error}
      </p>
    )}
  </div>
);

const describedBy = (id: string, error?: string, hint?: boolean) => [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;

export function NotificationPreview({ data }: { data: Viewing }) {
  const a = apartmentById(data.apartament);
  const when = `${dayLabel(data.zi)}, ${slotLabel(data.interval)}`;
  return (
    <section aria-labelledby="preview-title" className="card p-5">
      <h2 id="preview-title" className="text-lg font-semibold">
        Ce ar primi echipa de vânzări
      </h2>
      <p className="mb-3 text-sm text-ink-700">O previzualizare. Nu s-a trimis niciun email.</p>
      <div className="rounded-lg border border-ink-100 bg-paper p-4 font-mono text-sm leading-relaxed">
        <p>
          <strong>Subiect:</strong> Vizionare nouă: {data.apartament}, {when}
        </p>
        <p className="mt-2">
          {data.prenume} vrea să vadă apartamentul {data.apartament}
          {a ? ` (${roomsLabel(a.rooms).toLowerCase()}, ${formatArea(a.usableArea)}, ${floorName(a.floor)}, acum ${statusLabel(a.status).toLowerCase()})` : ""}.
        </p>
        <p>Când: {when}</p>
        <p>Email: {data.email}</p>
        {data.mesaj && <p>Mesaj: {data.mesaj}</p>}
      </div>
    </section>
  );
}

export default function ViewingForm() {
  const hydrated = useHydrated();
  const [sp] = useSearchParams();
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [token, setToken] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  // A ref, not state: a double click fires twice before React re-renders the disabled button.
  const inFlight = useRef(false);
  const statusRef = useRef<HTMLDivElement>(null);
  // Dates depend on today, so they appear only after hydration (spec §4), and are recomputed when the tab comes
  // back into view and before each send, so a tab left open overnight never offers yesterday's list.
  const [days, setDays] = useState<string[]>([]);
  const refreshDays = () => {
    const fresh = availableDays(new Date());
    setDays((d) => (d.join() === fresh.join() ? d : fresh));
    setValues((v) => (v.zi && !fresh.includes(v.zi) ? { ...v, zi: "" } : v));
    return fresh;
  };
  useEffect(() => {
    if (!hydrated) return;
    refreshDays();
    const onVisible = () => document.visibilityState === "visible" && refreshDays();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const id = prefillApartment(sp);
    if (id) setValues((v) => (v.apartament ? v : { ...v, apartament: id }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const set = <K extends Field>(k: K, v: Values[K]) => {
    setValues((prev) => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    const fresh = refreshDays();
    const zi = values.zi && fresh.includes(values.zi) ? values.zi : "";
    const parsed = viewingSchema(new Date()).safeParse({ ...values, zi, acord: values.acord ? "da" : "" });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const k = issue.path[0] as Field;
        if (!next[k]) next[k] = MESSAGES[k] ?? issue.message;
      }
      // Render the errors (aria-invalid, aria-describedby, the text) before focus moves, so a screen reader
      // announces the field together with its error.
      flushSync(() => {
        setErrors(next);
        setStatus({ kind: "error", code: "invalid" });
      });
      const first = ORDER.find((k) => next[k]);
      if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    if (!token) {
      setStatus({ kind: "error", code: "turnstile" });
      statusRef.current?.focus();
      return;
    }
    setStatus({ kind: "sending" });
    inFlight.current = true;
    const fd = new FormData(formRef.current!);
    fd.set("acord", "da");
    fd.set("cf-turnstile-response", token);
    const result = await send(fd);
    inFlight.current = false;
    if (result === "ok") {
      setStatus({ kind: "sent", data: parsed.data });
      window.scrollTo({ top: 0 });
      return;
    }
    // The server spends the token on its Turnstile check before anything else can fail, so every failed send needs
    // a fresh one, not only a 403.
    setToken(null);
    setResetKey((k) => k + 1);
    if (result === "invalid") {
      // The browser checked everything already, so a 422 means the clocks disagree about which days are open
      // (a send across midnight, or a wrong device clock): point at the day.
      refreshDays();
      flushSync(() => {
        setErrors((er) => ({ ...er, zi: MESSAGES.zi }));
        setValues((v) => ({ ...v, zi: "" }));
        setStatus({ kind: "error", code: "invalid" });
      });
      formRef.current?.querySelector<HTMLElement>('[name="zi"]')?.focus();
      return;
    }
    setStatus({ kind: "error", code: result });
    statusRef.current?.focus();
  };

  if (status.kind === "sent") {
    const d = status.data;
    return (
      <div className="space-y-6" data-testid="viewing-sent">
        <div role="status" className="card border-liber-text/30 bg-liber-soft p-5">
          <h2 className="text-2xl font-semibold text-liber-text">Cererea ta a fost trimisă</h2>
          <p className="mt-2 text-ink-900">
            Într-un proiect real, un consultant te-ar contacta ca să confirme ora. Aici e un demo: nu te va suna și nu-ți va scrie nimeni, iar cererea se șterge
            după 30 de zile.
          </p>
        </div>
        <NotificationPreview data={d} />
        <div className="flex flex-wrap gap-3">
          <Link to={apartmentPath(d.apartament)} className="btn-ghost">
            Înapoi la apartamentul {d.apartament}
          </Link>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setValues(EMPTY);
              setToken(null);
              setResetKey((k) => k + 1);
              setStatus({ kind: "idle" });
            }}
          >
            Trimite altă cerere
          </button>
        </div>
      </div>
    );
  }

  const sending = status.kind === "sending";
  const err = (k: Field) => errors[k];
  return (
    <form ref={formRef} noValidate onSubmit={onSubmit} className="space-y-5" aria-describedby="form-note">
      <p id="form-note" className="text-sm text-ink-700">
        Toate câmpurile sunt obligatorii, în afară de mesaj.
      </p>
      <noscript>
        <p className="rounded-lg bg-rezervat-soft p-3 text-sm text-rezervat-text">
          Formularul are nevoie de JavaScript ca să trimită cererea și să verifice că nu ești un robot. Pornește JavaScript și reîncarcă pagina.
        </p>
      </noscript>

      <FieldShell id="apartament" label="Apartamentul" error={err("apartament")}>
        <select id="apartament" name="apartament" className="input" value={values.apartament} aria-invalid={!!err("apartament")} aria-describedby={describedBy("apartament", err("apartament"))} onChange={(e) => set("apartament", e.target.value)}>
          <option value="">Alege apartamentul</option>
          {(["A", "B", "C"] as const).map((b) => (
            <optgroup key={b} label={`Bloc ${b}`}>
              {bookable
                .filter((a) => a.block === b)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.id} · {roomsLabel(a.rooms)} · {formatArea(a.usableArea)}
                    {a.status === "rezervat" ? " · rezervat" : ""}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </FieldShell>

      <div className="grid gap-5 sm:grid-cols-2">
        <FieldShell id="prenume" label="Prenumele" error={err("prenume")}>
          <input id="prenume" name="prenume" autoComplete="given-name" className="input" value={values.prenume} aria-invalid={!!err("prenume")} aria-describedby={describedBy("prenume", err("prenume"))} onChange={(e) => set("prenume", e.target.value)} />
        </FieldShell>
        <FieldShell id="email" label="Email" error={err("email")}>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" className="input" value={values.email} aria-invalid={!!err("email")} aria-describedby={describedBy("email", err("email"))} onChange={(e) => set("email", e.target.value)} />
        </FieldShell>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FieldShell id="zi" label="Ziua preferată" hint="Luni–sâmbătă, în următoarele două săptămâni." error={err("zi")}>
          <select id="zi" name="zi" className="input" value={values.zi} aria-invalid={!!err("zi")} aria-describedby={describedBy("zi", err("zi"), true)} onChange={(e) => set("zi", e.target.value)}>
            <option value="">Alege ziua</option>
            {days.map((d) => (
              <option key={d} value={d}>
                {dayLabel(d)}
              </option>
            ))}
          </select>
        </FieldShell>
        <fieldset aria-describedby={err("interval") ? "interval-error" : undefined}>
          <legend className="label">Intervalul orar</legend>
          <div className="grid grid-cols-2 gap-2">
            {SLOTS.map((s) => (
              <label key={s} className="relative flex">
                <input type="radio" name="interval" value={s} checked={values.interval === s} onChange={() => set("interval", s)} className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-invalid={!!err("interval")} />
                <span className="chip w-full peer-checked:border-ink-800 peer-checked:bg-ink-800 peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink-600">
                  {slotLabel(s)}
                </span>
              </label>
            ))}
          </div>
          {err("interval") && (
            <p id="interval-error" className="mt-1 text-sm font-medium text-red-800">
              {err("interval")}
            </p>
          )}
        </fieldset>
      </div>

      <FieldShell id="mesaj" label={<>Mesaj <span className="font-normal text-ink-700">(opțional)</span></>} error={err("mesaj")}>
        <textarea id="mesaj" name="mesaj" rows={3} maxLength={500} className="input py-2" value={values.mesaj} aria-invalid={!!err("mesaj")} aria-describedby={describedBy("mesaj", err("mesaj"))} onChange={(e) => set("mesaj", e.target.value)} />
      </FieldShell>

      <div>
        <div className="flex items-start gap-3">
          <input id="acord" name="acord" type="checkbox" value="da" className="mt-1 h-5 w-5 shrink-0 accent-ink-800" checked={values.acord} aria-invalid={!!err("acord")} aria-describedby={describedBy("acord", err("acord"))} onChange={(e) => set("acord", e.target.checked)} />
          <label htmlFor="acord" className="text-sm text-ink-900">
            Sunt de acord ca datele mele să fie păstrate 30 de zile pentru această cerere demonstrativă.{" "}
            <Link to="/confidentialitate" className="link">
              Ce se întâmplă cu ele
            </Link>
          </label>
        </div>
        {err("acord") && (
          <p id="acord-error" className="mt-1 text-sm font-medium text-red-800">
            {err("acord")}
          </p>
        )}
      </div>

      {/* Honeypot: hidden from people and from assistive technology (spec §9.1). */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="bot-field">Nu completa acest câmp</label>
        <input id="bot-field" name="bot-field" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      {hydrated && (
        <Turnstile
          resetKey={resetKey}
          onToken={setToken}
          onExpire={() => setToken(null)}
          onLoadError={() => setStatus({ kind: "error", code: "turnstile-load" })}
        />
      )}

      <div ref={statusRef} tabIndex={-1} role="status" aria-live="polite" className="min-h-[1.5rem] text-sm font-medium text-red-800 outline-none" data-testid="form-status">
        {status.kind === "error" ? SERVER_MESSAGES[status.code] : ""}
      </div>

      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={!hydrated || sending}>
        {sending ? "Se trimite…" : "Trimite cererea"}
      </button>
    </form>
  );
}
