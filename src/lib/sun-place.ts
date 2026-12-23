import "server-only";

import type { Place } from "@/lib/sun";

/** Paris, the clock the deployment runs on. */
const DEFAULT_PLACE: Place = { latitude: 48.86, longitude: 2.35 };

/**
 * Where the sun is looked at from: the town of the server, from configuration.
 *
 * Never the reader's position, which is nobody's business here. Read straight
 * from the process, like the name of the server: a wrong value costs an
 * appearance that turns at the wrong hour, not a page.
 */
export function sunPlace(): Place {
  return {
    latitude: degrees(process.env.SUN_LATITUDE, 90) ?? DEFAULT_PLACE.latitude,
    longitude:
      degrees(process.env.SUN_LONGITUDE, 180) ?? DEFAULT_PLACE.longitude,
  };
}

function degrees(raw: string | undefined, limit: number): number | null {
  if (!raw?.trim()) return null;
  const value = Number(raw);
  return Number.isFinite(value) && Math.abs(value) <= limit ? value : null;
}
