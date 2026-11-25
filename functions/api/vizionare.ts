// POST /api/vizionare: the viewing-request endpoint. The logic lives in src/lib/submission.ts, tested in Node;
// this file only wires in the real KV namespace, the Turnstile check and the id.
// Relative import: Pages Functions bundling doesn't know the "@" alias.
import { handleViewing, type SubmissionDeps, type VerifyTurnstile } from "../../src/lib/submission";

interface Env {
  VIZIONARI: KVNamespace;
  TURNSTILE_SECRET?: string;
}

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const VERIFY_TIMEOUT_MS = 5000;

const turnstileVerifier =
  (secret: string | undefined): VerifyTurnstile =>
  async (token, ip) => {
    if (!secret) {
      console.error("TURNSTILE_SECRET is not set");
      return false;
    }
    const body = new FormData();
    body.append("secret", secret);
    body.append("response", token);
    if (ip) body.append("remoteip", ip);
    // A network error or the timeout throws; handleViewing treats that as a failed check (403 turnstile).
    const res = await fetch(SITEVERIFY, { method: "POST", body, signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS) });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: unknown };
    return data.success === true;
  };

const depsFor = (env: Env): SubmissionDeps => ({
  kv: env.VIZIONARI,
  verify: turnstileVerifier(env.TURNSTILE_SECRET),
  now: () => new Date(),
  randomId: () => crypto.randomUUID().slice(0, 6),
});

// Every method goes through handleViewing, which answers 405 for anything but POST.
export const onRequest: PagesFunction<Env> = ({ request, env }) => handleViewing(request, depsFor(env));
