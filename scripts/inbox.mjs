// Downloads the newest quote requests from the CERERI KV namespace into inbox/<id>/ (git-ignored).
//   npm run inbox                      the 10 newest, from the real namespace (needs `wrangler login`)
//   npm run inbox -- --last 3          the 3 newest
//   npm run inbox -- --local           read the local namespace that `npm run dev:full` writes to
// Each folder gets cerere.json and poza1.jpg ... pozaN.jpg. The summary line never shows the name or the contact.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BINDING = "VIZIONARI";
const PREFIX = "vizionare:";
const OUT = "inbox";
const PHOTO_KEY = /:poza\d+$/;

function usage(message) {
  if (message) console.error(`inbox: ${message}`);
  console.error("usage: npm run inbox -- [--local | --remote] [--last N]");
  process.exit(message ? 1 : 0);
}

function parseArgs(argv) {
  let local = false;
  let last = 10;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--local") local = true;
    else if (a === "--remote") local = false;
    else if (a === "--help" || a === "-h") usage();
    else if (a === "--last") {
      const v = argv[++i];
      if (v === undefined || !/^[1-9]\d*$/.test(v)) usage("--last needs a positive whole number");
      last = Number(v);
    } else usage(`unknown argument ${a}`);
  }
  return { local, last };
}

// Wrangler writes progress to stderr and the value to stdout, so stdout is safe to parse and to save as bytes.
function wrangler(args, local) {
  const res = spawnSync("npx", ["wrangler", "kv", "key", ...args, "--binding", BINDING, local ? "--local" : "--remote"], {
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (res.error) throw res.error;
  if (res.status !== 0) throw new Error(`wrangler ${args[0]} failed:\n${res.stderr.toString().trim()}`);
  return res.stdout;
}

// The id is ISO time + "-" + 6 characters; it becomes a folder name, so nothing that could leave inbox/ gets through.
const safeId = (id) => id !== "" && id !== "." && id !== ".." && !/[\\/\0]/.test(id);

function main() {
  const { local, last } = parseArgs(process.argv.slice(2));
  const names = JSON.parse(wrangler(["list", "--prefix", PREFIX], local).toString("utf8")).map((k) => k.name);
  // Keys sort by time, so the newest are last. Photo keys are skipped: each record names how many it has.
  const records = names.filter((n) => n.startsWith(PREFIX) && !PHOTO_KEY.test(n)).sort().slice(-last).reverse();
  if (records.length === 0) {
    console.log(`inbox: no requests in the ${local ? "local" : "remote"} namespace`);
    return;
  }
  for (const key of records) {
    const id = key.slice(PREFIX.length);
    if (!safeId(id)) {
      console.error(`inbox: skipped a key with an unsafe id: ${JSON.stringify(key)}`);
      continue;
    }
    const raw = wrangler(["get", key], local);
    const record = JSON.parse(raw.toString("utf8"));
    const dir = join(OUT, id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "cerere.json"), raw);
    const photos = Number.isInteger(record.poze) ? record.poze : 0;
    for (let n = 1; n <= photos; n++) writeFileSync(join(dir, `poza${n}.jpg`), wrangler(["get", `${key}:poza${n}`], local));
    console.log([record.primitLa ?? id, record.serviciuLabel ?? record.serviciu, record.localitateLabel ?? record.localitate, `${photos} poze`].join(" | "));
  }
  console.log(`inbox: ${records.length} request(s) saved under ${OUT}/. Delete the folder after you have looked at it.`);
}

try {
  main();
} catch (e) {
  console.error(`inbox: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}
