// The about-demo, privacy and 404 pages (spec §6).
import { Link } from "react-router-dom";
import { site } from "@/config/site";
import { results } from "@/content/rezultate";
import { PageTitle } from "@/components/chrome";

const Prose = ({ children }: { children: React.ReactNode }) => (
  <div className="mx-auto max-w-3xl space-y-4 px-4 text-ink-800 [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-ink-900 [&_li]:ml-5 [&_li]:list-disc">
    {children}
  </div>
);

export function AboutDemo() {
  return (
    <>
      <PageTitle title="Despre acest demo">
        <p>
          {site.project} e un site demonstrativ realizat de <a href={site.qzUrl} className="link">Quality Zone</a>, ca exemplu de site de prezentare pentru
          un dezvoltator imobiliar: un model 3D al blocurilor din care alegi apartamentul, plus o cale 2D care face același lucru.
        </p>
      </PageTitle>
      <Prose>
        <h2>Ce e inventat</h2>
        <ul>
          <li>Dezvoltatorul, {site.developer}, și proiectul, {site.project}. Nu există nicio firmă și niciun ansamblu cu aceste nume.</li>
          <li>Blocurile, apartamentele, planurile și statusurile (liber, rezervat, vândut).</li>
          <li>Prețurile. Sunt ilustrative, fără TVA, și nu reflectă piața din {site.city}.</li>
        </ul>
        <p>
          Orașul e real, dar proiectul nu are adresă, cartier sau hartă, ca să nu pară că există undeva. Nu am pus nici telefon, nici program, nici păreri
          de clienți.
        </p>

        <h2>Ce e real</h2>
        <ul>
          <li>Modelul 3D e construit în cod din aceleași forme ca planurile, fără modele 3D cumpărate.</li>
          <li>Modelul se încarcă doar pe ecrane mari, după ce pagina e gata, sau când apeși „Vezi modelul 3D”. Pe telefon nu se descarcă dacă nu-l ceri.</li>
          <li>Tot ce face modelul se poate face și din butoane, din planurile etajelor și din listă, cu tastatura sau cu un cititor de ecran.</li>
          <li>Formularul de vizionare chiar trimite cererea, protejată de Cloudflare Turnstile. Cererea nu ajunge la nicio echipă de vânzări și se șterge după 30 de zile.</li>
        </ul>

        <h2>Rezultate măsurate</h2>
        {results ? (
          <p>{results.summary}</p>
        ) : (
          <p>
            Rezultatele Lighthouse, axe și ale testelor automate (Playwright) se publică aici, cu data lor, după lansarea pe adresa live. Nu publicăm cifre
            care nu vin dintr-o măsurătoare reală.
          </p>
        )}
        <p>
          Site-ul are <code>noindex</code> pe fiecare pagină, ca Google să nu-l arate nimănui drept proiect real. De aceea scorul SEO din Lighthouse nu poate
          ajunge la 100: verificarea „Page is blocked from indexing” pică intenționat.
        </p>

        <h2>Vrei unul pentru proiectul tău?</h2>
        <p>
          Quality Zone face site-uri, teste și automatizări pentru firme mici și medii. <a href={site.qzUrl} className="link">Vezi ce facem</a>.
        </p>
      </Prose>
    </>
  );
}

export function Privacy() {
  return (
    <>
      <PageTitle title="Confidențialitate" />
      <Prose>
        <p>Acesta e un site demonstrativ. Singurul loc unde poți scrie date despre tine e formularul de vizionare.</p>
        <h2>Ce păstrăm</h2>
        <p>
          Ce scrii în formular: apartamentul ales, prenumele, adresa de email, ziua și intervalul preferat și mesajul, dacă scrii unul. Le păstrăm în
          Cloudflare Workers KV, un serviciu de stocare al Cloudflare, firma care găzduiește site-ul.
        </p>
        <h2>Cât timp</h2>
        <p>Fiecare cerere se șterge automat după 30 de zile.</p>
        <h2>Cine le vede</h2>
        <p>
          Nimeni nu te va contacta: {site.developer} nu există, deci cererea nu ajunge la nicio echipă de vânzări. Doar Quality Zone, care a făcut demo-ul,
          poate citi cererile, ca să verifice că formularul funcționează.
        </p>
        <h2>Verificarea că nu ești un robot</h2>
        <p>
          Formularul folosește Cloudflare Turnstile, care verifică, de obicei fără să-ți ceară nimic, că cererea vine de la un om. Turnstile e tot un serviciu
          Cloudflare.
        </p>
        <h2>Ștergere mai devreme</h2>
        <p>
          Dacă vrei să-ți ștergem cererea înainte de 30 de zile, scrie-ne prin <a href={site.qzUrl} className="link">site-ul Quality Zone</a>.
        </p>
      </Prose>
    </>
  );
}

export function NotFoundContent() {
  return (
    <>
      <PageTitle title="Pagina nu există">
        <p>Poate apartamentul sau etajul s-a scris greșit.</p>
      </PageTitle>
      <div className="mx-auto flex max-w-7xl flex-wrap gap-3 px-4">
        <Link to="/" className="btn-primary">
          Înapoi la ansamblu
        </Link>
        <Link to="/apartamente" className="btn-ghost">
          Toate apartamentele
        </Link>
      </div>
    </>
  );
}
