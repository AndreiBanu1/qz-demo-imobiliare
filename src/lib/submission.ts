// The Pages Function's logic (functions/api/vizionare.ts), kept pure so it can be tested in Node:
// KV, the Turnstile check, the clock and the random id are passed in. Spec §9.3, steps 1–8, in order.
// Relative imports only: the Pages Function bundler doesn't know the "@" alias.
import { bucharestDate, FIELD_NAMES, viewingSchema } from "../core/viewing-schema";

export const MAX_BODY = 16 * 1024;
export const DAILY_CAP = 50;
export const TTL_SECONDS = 30 * 24 * 3600;
const CAP_TTL_SECONDS = 2 * 24 * 3600;

export interface KvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts: { expirationTtl: number }): Promise<void>;
}

export type VerifyTurnstile = (token: string, ip: string | null) => Promise<boolean>;

export interface SubmissionDeps {
  kv: KvLike;
  verify: VerifyTurnstile;
  now: () => Date;
  randomId: () => string;
}

export type ErrorCode = "method" | "too-large" | "turnstile" | "invalid" | "limit" | "server";

const json = (status: number, body: { ok: true } | { error: ErrorCode }, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      // _headers doesn't apply to Functions, so every response sets these itself.
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    },
  });
const fail = (status: number, error: ErrorCode) => json(status, { error });

class TooLarge extends Error {}

async function readCapped(body: ReadableStream<Uint8Array>, cap: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) {
      reader.releaseLock();
      throw new TooLarge();
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

export async function handleViewing(req: Request, deps: SubmissionDeps): Promise<Response> {
  try {
    return await handle(req, deps);
  } catch (e) {
    console.error(e);
    return fail(500, "server");
  }
}

async function handle(req: Request, deps: SubmissionDeps): Promise<Response> {
  // 1. Only POST.
  if (req.method !== "POST") return json(405, { error: "method" }, { Allow: "POST" });

  // 2. Form bodies only, at most 16 KB: the declared length first, then the bytes actually read.
  const contentType = req.headers.get("content-type") ?? "";
  if (!/^(multipart\/form-data|application\/x-www-form-urlencoded)\b/i.test(contentType)) return fail(422, "invalid");
  const declared = req.headers.get("content-length");
  if (declared !== null && !(Number(declared) <= MAX_BODY)) return fail(413, "too-large");
  let fd: FormData;
  try {
    const bytes = req.body ? await readCapped(req.body, MAX_BODY) : new Uint8Array();
    fd = await new Response(bytes, { headers: { "content-type": contentType } }).formData();
  } catch (e) {
    if (e instanceof TooLarge) return fail(413, "too-large");
    return fail(422, "invalid");
  }

  // 3. A filled honeypot: answer like a success and store nothing.
  const bot = fd.get("bot-field");
  if (typeof bot === "string" && bot !== "") return json(200, { ok: true });

  // 4. Turnstile. A check that can't be completed counts as failed.
  const token = fd.get("cf-turnstile-response");
  if (typeof token !== "string" || token === "") return fail(403, "turnstile");
  let human = false;
  try {
    human = await deps.verify(token, req.headers.get("CF-Connecting-IP"));
  } catch {
    human = false;
  }
  if (!human) return fail(403, "turnstile");

  // 5. The same schema the browser used. Files are never accepted.
  const fields: Record<string, string> = {};
  for (const name of FIELD_NAMES) {
    const v = fd.get(name);
    if (v === null) continue;
    if (typeof v !== "string") return fail(422, "invalid");
    fields[name] = v;
  }
  const now = deps.now();
  const parsed = viewingSchema(now).safeParse(fields);
  if (!parsed.success) return fail(422, "invalid");

  // 6. The daily cap. KV isn't atomic and reads can be cached at the edge, so concurrent requests may overshoot it
  // somewhat; that's acceptable because nothing is sent anywhere. The counter is written before the record, so a
  // failed counter write never leaves a stored request behind a 503 (which a retry would duplicate).
  const capKey = `cap:${bucharestDate(now)}`;
  let used = 0;
  try {
    used = Number((await deps.kv.get(capKey)) ?? "0") || 0;
  } catch {
    return fail(503, "limit");
  }
  if (used >= DAILY_CAP) return fail(429, "limit");

  // 7. Store for 30 days.
  const receivedAt = now.toISOString();
  const key = `vizionare:${receivedAt}-${deps.randomId()}`;
  try {
    await deps.kv.put(capKey, String(used + 1), { expirationTtl: CAP_TTL_SECONDS });
    await deps.kv.put(key, JSON.stringify({ ...parsed.data, primitLa: receivedAt }), { expirationTtl: TTL_SECONDS });
  } catch (e) {
    console.error(e);
    return fail(503, "limit");
  }
  return json(200, { ok: true });
}
