// Prerendered markup (spec §6, §9.1): what the static HTML contains before any JavaScript runs.
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import AppRoutes from "@/AppRoutes";
import { pages, pageFor } from "@/config/pages";
import { apartments } from "@/data/inventory";
import { prefillApartment } from "@/lib/prefill";
import { shouldAutoLoad, AUTO_LOAD_QUERY } from "@/lib/webgl";
import { renderHead } from "@/seo/head";

const render = (url: string) =>
  renderToString(
    <StaticRouter location={url}>
      <AppRoutes />
    </StaticRouter>,
  );

describe("pages", () => {
  it("lists 133 unique routes", () => {
    expect(pages).toHaveLength(5 + 3 + 23 + 102);
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
    expect(pages.map((p) => p.path)).toEqual(expect.arrayContaining(["/", "/bloc/B/etaj/p", "/bloc/A/etaj/6", "/apartamente/C-6-02"]));
    expect(pageFor("/bloc/A/etaj/7").path).toBe("/404");
  });

  it("writes a noindex head without canonical or structured data", () => {
    const head = renderHead(pageFor("/apartamente/B-4-03"));
    expect(head).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(head).not.toContain("canonical");
    expect(head).not.toContain("ld+json");
    expect(renderHead(pageFor("/"))).toContain('rel="preload" as="image"');
    expect(renderHead(pageFor("/apartamente"))).not.toContain("preload");
  });
});

describe("prerendered markup", () => {
  it("an apartment page has the banner, the price label and the room table", () => {
    const html = render("/apartamente/A-0-01");
    expect(html).toContain("Site demonstrativ realizat de Quality Zone");
    expect(html).toContain("Prețuri ilustrative, fără TVA");
    expect(html).toContain("Suprafață utilă");
    expect(html).toContain('href="/vizionare?apartament=A-0-01"');
  });

  it("a floor page has one link per apartment, named by its visible text first", () => {
    const html = render("/bloc/B/etaj/4");
    const links = [...html.matchAll(/<a [^>]*aria-label="(B-4-\d\d, [^"]+)"/g)].map((m) => m[1]);
    expect(links).toHaveLength(6);
    expect(links).toContain("B-4-03, 2 camere, liber, 65,00\u00a0m²");
  });

  it("a sold apartment's page has no viewing link in the page body", () => {
    const sold = apartments.find((a) => a.status === "vandut")!;
    const html = render(`/apartamente/${sold.id}`);
    expect(html).not.toContain(`/vizionare?apartament=${sold.id}`);
    expect(html).toContain("Vândut. Vezi mai jos apartamente asemănătoare libere.");
  });

  it("the form has every field, a disabled submit, the noscript line and no Turnstile script", () => {
    const html = render("/vizionare");
    for (const name of ["apartament", "prenume", "email", "zi", "interval", "mesaj", "acord", "bot-field"]) expect(html).toContain(`name="${name}"`);
    expect(html).toMatch(/<button type="submit"[^>]*disabled/);
    expect(html).toContain("Formularul are nevoie de JavaScript");
    expect(html).not.toContain("challenges.cloudflare.com");
    // No dates before hydration: the day select has only its placeholder.
    expect(html).toMatch(/<select id="zi"[^>]*><option value=""[^>]*>Alege ziua<\/option><\/select>/);
  });

  it("the explorer shows the picture and no 3D code", () => {
    const html = render("/");
    expect(html).toContain("/model/ansamblu-800.webp");
    expect(html).not.toContain("<canvas");
    expect(html).toContain("56 de apartamente libere");
  });
});

describe("prefill and 3D loading rules", () => {
  it("prefills only free or reserved apartments", () => {
    const sold = apartments.find((a) => a.status === "vandut")!.id;
    const reserved = apartments.find((a) => a.status === "rezervat")!.id;
    expect(prefillApartment(new URLSearchParams("apartament=A-0-01"))).toBe("A-0-01");
    expect(prefillApartment(new URLSearchParams(`apartament=${reserved}`))).toBe(reserved);
    expect(prefillApartment(new URLSearchParams(`apartament=${sold}`))).toBeNull();
    expect(prefillApartment(new URLSearchParams("apartament=Z-1-01"))).toBeNull();
    expect(prefillApartment(new URLSearchParams(""))).toBeNull();
  });

  it("auto-loads the 3D only on wide screens with a fine pointer and WebGL", () => {
    const mq = (wide: boolean, fine: boolean) => (q: string) => q === AUTO_LOAD_QUERY && wide && fine;
    expect(shouldAutoLoad(mq(true, true), true)).toBe(true);
    expect(shouldAutoLoad(mq(false, true), true)).toBe(false);
    expect(shouldAutoLoad(mq(true, false), true)).toBe(false);
    expect(shouldAutoLoad(mq(true, true), false)).toBe(false);
  });
});
