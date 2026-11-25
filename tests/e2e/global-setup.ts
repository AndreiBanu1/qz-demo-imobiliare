// The local KV keeps the daily cap between runs; clear today's counter so repeated runs never hit 429.
import { kv, kvKeys } from "./helpers";

export default function globalSetup() {
  try {
    for (const key of kvKeys("cap:")) kv("delete", key);
  } catch {
    // First run: no local KV yet.
  }
}
