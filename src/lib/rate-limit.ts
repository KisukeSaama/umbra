import { RateLimitedError } from "@/lib/errors";

/**
 * In-memory fixed-window rate limiting.
 *
 * Umbra runs as a single instance, so a map is enough and saves a dependency.
 * It guards writes (requests, votes, sign-in pins), and bounds the reads.
 */

export type Quota = { max: number; windowMs: number };

export const perMinute = (max: number): Quota => ({ max, windowMs: 60_000 });

type Window = { startedAt: number; count: number; ttlMs: number };

const windows = new Map<string, Window>();

/** How often the map is walked, and how long a window may stay in it. */
const PURGE_EVERY_MS = 60_000;
let purgedAt = 0;

export function checkRate(
  bucket: string,
  key: string,
  quota: Quota,
  now = Date.now(),
) {
  /*
   * Opportunistic purge: the map stays the size of recent traffic, with no
   * timer to own. Once a minute and not on every call: an anonymous caller
   * chooses some of the keys, and must not be able to make every other call
   * walk what they left behind.
   */
  if (now - purgedAt >= PURGE_EVERY_MS || now < purgedAt) {
    purgedAt = now;
    for (const [entryKey, window] of windows)
      if (now - window.startedAt > window.ttlMs) windows.delete(entryKey);
  }

  const mapKey = `${bucket}:${key}`;
  const window = windows.get(mapKey);
  if (!window || now - window.startedAt >= quota.windowMs) {
    windows.set(mapKey, {
      startedAt: now,
      count: 1,
      ttlMs: Math.max(quota.windowMs * 4, PURGE_EVERY_MS),
    });
    return;
  }

  window.count += 1;
  if (window.count > quota.max) throw new RateLimitedError();
}

/**
 * Address behind an anonymous request, for the buckets keyed on it.
 *
 * Umbra sits behind Cloudflare and Traefik. Cloudflare names the visitor in
 * `CF-Connecting-IP`, which nothing upstream of it can forge; Traefik names its
 * own peer in `X-Real-IP`. `X-Forwarded-For` comes last: its first entry is
 * whatever the visitor chose to send, so it is only a hint, never the key on
 * its own. The anonymous buckets pair it with a global quota for that reason.
 *
 * `CF-Connecting-IP` is only as good as the guarantee that nothing reaches the
 * origin except through Cloudflare; that guarantee is the platform's, see
 * "The origin answers Cloudflare only" in `docs/deployment.md`.
 */
export function clientAddress(headers: Pick<Headers, "get">): string {
  const direct =
    headers.get("cf-connecting-ip")?.trim() || headers.get("x-real-ip")?.trim();
  if (direct) return direct;

  const forwarded = headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || "unknown";
}

/** Test-only. */
export function resetRateLimits() {
  windows.clear();
  purgedAt = 0;
}
