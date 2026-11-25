// Build check (spec §7.6): gzip size limits. First-paint JS is the entry script plus its modulepreload links in
// dist/index.html; the 3D chunk is everything Vite put in scene3d-*.js. Writes dist/budget.json.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const KB = 1024;
const LIMITS = { firstPaintJs: 120 * KB, scene3d: 300 * KB, css: 25 * KB, poster: 120 * KB };
const gz = (p) => gzipSync(readFileSync(p), { level: 9 }).length;

const html = readFileSync("dist/index.html", "utf8");
const refs = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1]);
const firstPaint = [...new Set(refs)];
const assets = readdirSync("dist/assets");
const scene = assets.filter((f) => /^scene3d-.*\.js$/.test(f));
const css = assets.filter((f) => f.endsWith(".css"));
const poster = "public/model/ansamblu-1600.webp";

const sizes = {
  firstPaintJs: firstPaint.reduce((s, f) => s + gz(join("dist", f)), 0),
  scene3d: scene.reduce((s, f) => s + gz(join("dist/assets", f)), 0),
  css: css.reduce((s, f) => s + gz(join("dist/assets", f)), 0),
  // Already compressed; the raw size is what travels.
  poster: existsSync(poster) ? readFileSync(poster).length : 0,
};

const problems = [];
if (scene.length === 0) problems.push("no scene3d chunk: the 3D code isn't split out");
if (firstPaint.some((f) => f.includes("scene3d"))) problems.push("index.html loads the 3D chunk on first paint");
// POSTER_BOOTSTRAP=1 lets the very first build run without the picture, so `npm run poster` can render it.
if (!existsSync(poster) && process.env.POSTER_BOOTSTRAP !== "1") problems.push(`${poster} is missing (npm run poster)`);
for (const [k, limit] of Object.entries(LIMITS)) if (sizes[k] > limit) problems.push(`${k}: ${(sizes[k] / KB).toFixed(1)} KB > ${limit / KB} KB`);

console.log("check-budget (gzip KB):");
for (const k of Object.keys(LIMITS)) console.log(`  ${k.padEnd(13)} ${(sizes[k] / KB).toFixed(1).padStart(7)} / ${LIMITS[k] / KB}`);
writeFileSync("dist/budget.json", JSON.stringify({ limitsKB: Object.fromEntries(Object.entries(LIMITS).map(([k, v]) => [k, v / KB])), sizesBytes: sizes, firstPaint, scene }, null, 2));
if (problems.length) {
  console.error(`check-budget: ${problems.join("; ")}`);
  process.exit(1);
}
console.log("check-budget: ok");
