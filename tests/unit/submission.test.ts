import { describe, expect, it, vi } from "vitest";
import { DAILY_CAP, handleViewing, TTL_SECONDS, type KvLike } from "@/lib/submission";
import { availableDays, viewingSchema } from "@/core/viewing-schema";
import { apartments } from "@/data/inventory";

const NOW = new Date("2026-11-25T10:00:00.000Z"); // a Wednesday
const FREE = apartments.find((a) => a.status === "liber")!.id;
const SOLD = apartments.find((a) => a.status === "vandut")!.id;

function memoryKv(o: { failPut?: boolean; failGet?: boolean; cap?: number } = {}) {
  const store = new Map<string, string>();
  if (o.cap !== undefined) store.set("cap:2026-11-25", String(o.cap));
  const puts: { key: string; value: string; opts: { expirationTtl: number } }[] = [];
  const kv: KvLike = {
    async get(k) {
      if (o.failGet) throw new Error("get failed");
      return store.get(k) ?? null;
    },
    async put(k, v, opts) {
      if (o.failPut) throw new Error("put failed");
      puts.push({ key: k, value: v, opts });
      store.set(k, v);
    },
  };
  return { kv, store, puts };
}

const valid = (over: Record<string, string | null> = {}) => {
  const base: Record<string, string | null> = {
    apartament: FREE,
    prenume: "Ana",
    email: "ana@exemplu.ro",
    zi: "2026-11-27",
    interval: "14-16",
    mesaj: "",
    acord: "da",
    "bot-field": "",
    "cf-turnstile-response": "tok",
    ...over,
  };
  const fd = new FormData();
  for (const [k, v] of Object.entries(base)) if (v !== null) fd.append(k, v);
  return fd;
};

const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/vizionare", { method: "POST", body, headers: { "CF-Connecting-IP": "203.0.113.7", ...headers } });

const deps = (kv: KvLike, verify: (t: string, ip: string | null) => Promise<boolean> = async () => true) => ({
  kv,
  verify: vi.fn(verify),
  now: () => NOW,
  randomId: () => "abc123",
});

async function expectError(res: Response, status: number, error?: string) {
  expect(res.status).toBe(status);
  expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  expect(res.headers.get("Cache-Control")).toBe("no-store");
  if (error) expect(await res.json()).toEqual({ error });
}

describe("handleViewing", () => {
  it("answers 405 to anything but POST", async () => {
    const res = await handleViewing(new Request("http://localhost/api/vizionare"), deps(memoryKv().kv));
    await expectError(res, 405, "method");
    expect(res.headers.get("Allow")).toBe("POST");
  });

  it("refuses a body over 16 KB", async () => {
    const res = await handleViewing(post(valid({ mesaj: "x".repeat(17 * 1024) })), deps(memoryKv().kv));
    await expectError(res, 413, "too-large");
  });

  it("stores nothing for a filled honeypot but answers ok", async () => {
    const m = memoryKv();
    const d = deps(m.kv);
    const res = await handleViewing(post(valid({ "bot-field": "spam" })), d);
    expect(res.status).toBe(200);
    expect(m.puts).toHaveLength(0);
    expect(d.verify).not.toHaveBeenCalled();
  });

  it("answers 403 when Turnstile fails, throws or the token is missing", async () => {
    await expectError(await handleViewing(post(valid()), deps(memoryKv().kv, async () => false)), 403, "turnstile");
    await expectError(await handleViewing(post(valid()), deps(memoryKv().kv, async () => { throw new Error("net"); })), 403, "turnstile");
    await expectError(await handleViewing(post(valid({ "cf-turnstile-response": null })), deps(memoryKv().kv)), 403, "turnstile");
  });

  it("passes the visitor's IP to Turnstile", async () => {
    const d = deps(memoryKv().kv);
    await handleViewing(post(valid()), d);
    expect(d.verify).toHaveBeenCalledWith("tok", "203.0.113.7");
  });

  it.each([
    ["a missing first name", { prenume: null }],
    ["a sold apartment", { apartament: SOLD }],
    ["an unknown apartment", { apartament: "Z-1-01" }],
    ["a Sunday", { zi: "2026-11-29" }],
    ["15 days out", { zi: "2026-12-10" }],
    ["today", { zi: "2026-11-25" }],
    ["a bad email", { email: "ana" }],
    ["an unknown slot", { interval: "8-10" }],
    ["no consent", { acord: null }],
  ])("answers 422 for %s", async (_, over) => {
    await expectError(await handleViewing(post(valid(over)), deps(memoryKv().kv)), 422, "invalid");
  });

  it("answers 422 to a file field", async () => {
    const fd = valid();
    fd.set("mesaj", new File(["x"], "x.txt"));
    await expectError(await handleViewing(post(fd), deps(memoryKv().kv)), 422, "invalid");
  });

  it("stores a valid request for 30 days and counts it", async () => {
    const m = memoryKv();
    const res = await handleViewing(post(valid()), deps(m.kv));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    const rec = m.puts.find((p) => p.key.startsWith("vizionare:"))!;
    expect(rec.key).toBe("vizionare:2026-11-25T10:00:00.000Z-abc123");
    expect(rec.opts).toEqual({ expirationTtl: TTL_SECONDS });
    expect(TTL_SECONDS).toBe(2592000);
    expect(JSON.parse(rec.value)).toMatchObject({ apartament: FREE, prenume: "Ana", zi: "2026-11-27", interval: "14-16", primitLa: NOW.toISOString() });
    expect(m.store.get("cap:2026-11-25")).toBe("1");
  });

  it("writes the cap before the record, so a failed cap write stores nothing", async () => {
    const m = memoryKv();
    await handleViewing(post(valid()), deps(m.kv));
    expect(m.puts.map((p) => p.key.split(":")[0])).toEqual(["cap", "vizionare"]);
    const failing = memoryKv();
    let n = 0;
    const kv: KvLike = { get: failing.kv.get, put: async (k, v, o) => { if (n++ === 0) throw new Error("rate limited"); await failing.kv.put(k, v, o); } };
    await expectError(await handleViewing(post(valid()), deps(kv)), 503, "limit");
    expect(failing.puts).toHaveLength(0);
  });

  it("sends nosniff on every response", async () => {
    expect((await handleViewing(post(valid()), deps(memoryKv().kv))).headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect((await handleViewing(new Request("http://localhost/api/vizionare"), deps(memoryKv().kv))).headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("accepts a urlencoded body too", async () => {
    const body = new URLSearchParams([...valid().entries()] as [string, string][]);
    const res = await handleViewing(post(body), deps(memoryKv().kv));
    expect(res.status).toBe(200);
  });

  it("answers 429 at the daily cap", async () => {
    await expectError(await handleViewing(post(valid()), deps(memoryKv({ cap: DAILY_CAP }).kv)), 429, "limit");
    expect((await handleViewing(post(valid()), deps(memoryKv({ cap: DAILY_CAP - 1 }).kv))).status).toBe(200);
  });

  it("answers 503 when KV fails", async () => {
    await expectError(await handleViewing(post(valid()), deps(memoryKv({ failPut: true }).kv)), 503, "limit");
    await expectError(await handleViewing(post(valid()), deps(memoryKv({ failGet: true }).kv)), 503, "limit");
  });
});

describe("availableDays", () => {
  it("offers the next 14 days without Sundays, from tomorrow", () => {
    const days = availableDays(new Date("2026-11-28T10:00:00Z")); // Saturday
    expect(days[0]).toBe("2026-11-30"); // Sunday the 29th is skipped
    expect(days).toHaveLength(12);
    expect(days.every((d) => new Date(`${d}T12:00:00Z`).getUTCDay() !== 0)).toBe(true);
    expect(days.at(-1)).toBe("2026-12-12");
  });

  it("uses the Bucharest date near midnight", () => {
    // 22:30 UTC on the 25th is already the 26th in Bucharest (UTC+2 in winter).
    expect(availableDays(new Date("2026-11-25T22:30:00Z"))[0]).toBe("2026-11-27");
  });

  it("trims the first name and email", () => {
    const r = viewingSchema(NOW).safeParse({ apartament: FREE, prenume: "  Ana ", email: " ana@exemplu.ro ", zi: "2026-11-27", interval: "10-12", acord: "da" });
    expect(r.success && r.data.prenume).toBe("Ana");
  });
});
