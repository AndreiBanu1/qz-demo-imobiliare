// Downloads the newest viewing requests from the VIZIONARI KV namespace into inbox/<id>.json (git-ignored).
//   npm run inbox                      the 10 newest, from the real namespace (needs `wrangler login`)
//   npm run inbox -- --last 3          the 3 newest
//   npm run inbox -- --local           read the local namespace that `npm run dev:full` writes to
// The summary line never shows the first name or the email.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BINDING = "VIZIONARI";
const PREFIX = "vizionare:";
const OUT = "inbox";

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
  // Keys sort by time, so the newest are last.
  const records = names.filter((n) => n.startsWith(PREFIX)).sort().slice(-last).reverse();
  if (records.length === 0) {
    console.log(`inbox: no requests in the ${local ? "local" : "remote"} namespace`);
    return;
  }
  mkdirSync(OUT, { recursive: true });
  for (const key of records) {
    const id = key.slice(PREFIX.length);
    if (!safeId(id)) {
      console.error(`inbox: skipped a key with an unsafe id: ${JSON.stringify(key)}`);
      continue;
    }
    const raw = wrangler(["get", key, "--text"], local);
    const record = JSON.parse(raw.toString("utf8"));
    writeFileSync(join(OUT, `${id}.json`), raw);
    console.log([record.primitLa ?? id, record.apartament, record.zi, record.interval].join(" | "));
  }
  console.log(`inbox: ${records.length} request(s) saved under ${OUT}/. Delete the files after you have looked at it.`);
}

try {
  main();
} catch (e) {
  console.error(`inbox: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}
