// Writes a static HTML file per route (spec §6), so every page shows its content before (and without) JavaScript.
// Runs after both Vite builds.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const ssrDir = join(root, "dist-ssr");

const { render, pages, notFoundPage, renderHead } = await import(pathToFileURL(join(ssrDir, "entry-server.js")).href);

const template = readFileSync(join(dist, "index.html"), "utf8");
const HEAD = /<!--seo-head-->[\s\S]*?<!--\/seo-head-->/;
const APP = "<!--app-->";
if (!template.includes('<html lang="ro">')) throw new Error('index.html must have <html lang="ro">');
if (!HEAD.test(template)) throw new Error("index.html is missing the <!--seo-head--> … <!--/seo-head--> block");
if (!template.includes(APP)) throw new Error("index.html is missing <!--app--> inside #root");

let n = 0;
const write = (file, content) => {
  mkdirSync(dirname(join(dist, file)), { recursive: true });
  writeFileSync(join(dist, file), content);
  n++;
};

const pageHtml = (page, url) => template.replace(HEAD, () => renderHead(page)).replace(APP, () => render(url));

for (const page of pages) write(page.path === "/" ? "index.html" : `${page.path.slice(1)}.html`, pageHtml(page, page.path));
// Cloudflare Pages serves 404.html, with a 404 status, for any path that has no file.
write("404.html", pageHtml(notFoundPage, "/this-page-does-not-exist"));
console.log(`prerender: ${n} files (${pages.length} pages + 404.html)`);

rmSync(ssrDir, { recursive: true, force: true });
