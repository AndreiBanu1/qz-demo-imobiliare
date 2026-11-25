// Page chrome: the demo banner, header, footer and the invented-names notice (spec §4 and §6).
import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { site } from "@/config/site";
import { copy } from "@/copy";

export const DemoBanner = () => (
  <aside aria-label="Despre acest site" className="bg-ink-900 px-4 py-2 text-center text-sm text-white">
    <Link to="/despre-demo" className="font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white">
      {copy.banner}
    </Link>
  </aside>
);

const nav = [
  { to: "/", label: "Explorează", end: true },
  { to: "/apartamente", label: "Apartamente", end: false },
  { to: "/despre-demo", label: "Despre demo", end: false },
];

export const Header = () => (
  <header className="border-b border-ink-100 bg-paper/95">
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
      <Link to="/" className="group flex items-baseline gap-2">
        <span className="whitespace-nowrap font-display text-xl font-semibold text-ink-900 sm:text-2xl">{site.project}</span>
        <span className="hidden text-xs font-medium uppercase tracking-widest text-ink-600 sm:inline">de {site.developer}</span>
      </Link>
      <nav aria-label="Principal" className="-mx-3 flex flex-wrap items-center gap-0.5 text-sm sm:mx-0 sm:gap-1">
        {nav.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              `inline-flex min-h-11 items-center rounded-full px-3 font-medium ${isActive ? "text-ink-900 underline decoration-2 underline-offset-8" : "text-ink-700 hover:text-ink-900"}`
            }
          >
            {n.label}
          </NavLink>
        ))}
        <Link to="/vizionare" className="btn-primary ml-1">
          <span className="sm:hidden">Vizionare</span>
          <span className="hidden sm:inline">Programează o vizionare</span>
        </Link>
      </nav>
    </div>
  </header>
);

export const InventedNotice = ({ className = "" }: { className?: string }) => (
  <p className={`text-sm text-ink-700 ${className}`}>
    {copy.invented}{" "}
    <Link to="/despre-demo" className="link">
      Ce e real în acest demo
    </Link>
  </p>
);

export const Footer = () => (
  <footer className="mt-16 border-t border-ink-100 bg-white">
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 md:grid-cols-[2fr_1fr]">
      <div className="space-y-2">
        <p className="font-display text-lg font-semibold">{site.project}</p>
        <InventedNotice />
        <p className="text-sm text-ink-700">{copy.prices}</p>
      </div>
      <nav aria-label="Subsol" className="flex flex-col gap-1 text-sm">
        <Link to="/despre-demo" className="link w-fit py-1.5">Despre acest demo</Link>
        <Link to="/confidentialitate" className="link w-fit py-1.5">Confidențialitate</Link>
        <a href={site.qzUrl} className="link w-fit py-1.5">Quality Zone</a>
      </nav>
    </div>
  </footer>
);

export const Layout = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-screen flex-col">
    <DemoBanner />
    <Header />
    <main id="continut" className="flex-1">
      {children}
    </main>
    <Footer />
  </div>
);

export const PageTitle = ({ kicker, title, children }: { kicker?: ReactNode; title: ReactNode; children?: ReactNode }) => (
  <div className="mx-auto max-w-7xl px-4 pb-6 pt-8">
    {kicker && <div className="mb-2 text-sm text-ink-700">{kicker}</div>}
    <h1 className="text-3xl font-semibold text-ink-900 md:text-4xl">{title}</h1>
    {children && <div className="mt-3 max-w-3xl text-ink-800">{children}</div>}
  </div>
);
