// Renders the overview picture shown before the 3D loads (spec §7.6) from the real scene, so the picture and the
// model never disagree. Needs the site running: `npm run dev:full` (or `npm run serve` after a build).
//   npm run poster                 → public/model/ansamblu-1600.webp and ansamblu-800.webp
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const BASE = process.env.POSTER_URL ?? "http://localhost:8789";
const OUT = "public/model";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  // All statuses, so every façade looks the same in the picture.
  await page.goto(`${BASE}/?status=toate`, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-scene-ready]", { timeout: 60_000 });
  // Hide the HTML labels and controls that sit on top of the canvas.
  await page.addStyleTag({ content: "[data-scene-ready] > div[aria-hidden], [data-mode] [role=group] { display: none !important; }" });
  await page.waitForTimeout(1500);
  const shot = await page.locator("[data-scene-ready] canvas").screenshot({ type: "png" });
  const meta = await sharp(shot).metadata();
  console.log(`poster: captured ${meta.width}×${meta.height}`);
  for (const w of [1600, 800]) {
    const file = `${OUT}/ansamblu-${w}.webp`;
    const info = await sharp(shot).resize({ width: w, height: Math.round((w * 10) / 16), fit: "cover" }).webp({ quality: 78 }).toFile(file);
    console.log(`poster: ${file} ${(info.size / 1024).toFixed(1)} KB`);
  }
} finally {
  await browser.close();
}
