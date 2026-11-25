// Build check (spec §4): every HTML file is Romanian, noindex, nofollow, carries the demo banner, uses comma-below
// ș ț (never cedilla ş ţ) and never references the 3D chunk.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith(".html")) files.push(p);
  }
};
walk("dist");

const problems = [];
for (const f of files) {
  const html = readFileSync(f, "utf8");
  if (!html.includes('<html lang="ro">')) problems.push(`${f}: missing lang="ro"`);
  if ((html.match(/<meta name="robots" content="noindex, nofollow"/g) ?? []).length !== 1) problems.push(`${f}: needs exactly one robots noindex, nofollow`);
  if (!html.includes("Site demonstrativ realizat de Quality Zone")) problems.push(`${f}: missing the demo banner`);
  if (/[şţŞŢ]/.test(html)) problems.push(`${f}: cedilla ş/ţ instead of comma-below ș/ț`);
  if (html.includes("scene3d")) problems.push(`${f}: references the 3D chunk`);
  if (html.includes("challenges.cloudflare.com")) problems.push(`${f}: references Turnstile in prerendered HTML`);
}
if (files.length < 130) problems.push(`only ${files.length} HTML files; expected 138`);
if (problems.length) {
  console.error(`verify-seo: ${problems.length} problem(s)\n  ${problems.slice(0, 20).join("\n  ")}`);
  process.exit(1);
}
console.log(`verify-seo: ${files.length} HTML files ok`);
