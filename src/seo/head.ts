// The per-page <head> block written by scripts/prerender.mjs. Every page is noindex, nofollow (spec §4), so there
// is no canonical, no sitemap entry and no structured data.
import type { PageMeta } from "@/config/pages";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const renderHead = (page: PageMeta): string =>
  [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}" />`,
    `<meta name="robots" content="noindex, nofollow" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:locale" content="ro_RO" />`,
    // The overview picture is the largest element on the home page (spec §7.6); preload it there only.
    ...(page.path === "/"
      ? [
          `<link rel="preload" as="image" href="/model/ansamblu-800.webp" imagesrcset="/model/ansamblu-800.webp 800w, /model/ansamblu-1600.webp 1600w" imagesizes="(min-width: 1024px) 60vw, 100vw" fetchpriority="high" />`,
        ]
      : []),
  ].join("\n    ");
