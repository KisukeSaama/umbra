import "server-only";

import {
  LOCALE_COOKIE,
  DEFAULT_SERVER_NAME,
  isLocale,
  resolveLocale,
  type Locale,
} from "@/lib/i18n";
import { readCookie, readHeader } from "@/lib/request-context";

/**
 * The language the visitor picked by hand, or `null` when detection is left to
 * do its job. Read separately so the account menu can show which is in force.
 */
export function getLocaleOverride(): Locale | null {
  const value = readCookie(LOCALE_COOKIE);
  return isLocale(value) ? value : null;
}

/**
 * Server-side language resolution.
 *
 * Nothing is asked up front: the `Accept-Language` header decides, unless the
 * visitor has corrected it from the account menu.
 */
export function getLocale(): Locale {
  return resolveLocale(getLocaleOverride(), readHeader("accept-language"));
}

/**
 * What this installation calls its Plex server: "Umbra for ...", "Available on
 * ...". Read when a page is asked for, so one image serves any server, and
 * straight from the process rather than through `env()`: a wording never stops
 * a page.
 */
export function serverName(): string {
  return process.env.SERVER_NAME?.trim() || DEFAULT_SERVER_NAME;
}
