import "server-only";

import { cache } from "react";

import {
  LOCALE_COOKIE,
  createTranslator,
  DEFAULT_SERVER_NAME,
  isLocale,
  resolveLocale,
  type Locale,
  type Translator,
} from "@/lib/i18n";
import { readCookie, readHeader } from "@/lib/request-context";

/**
 * The language the visitor picked by hand, or `null` when detection is left to
 * do its job. Read separately so the account menu can show which is in force.
 */
export const getLocaleOverride = cache(async (): Promise<Locale | null> => {
  const value = await readCookie(LOCALE_COOKIE);
  return isLocale(value) ? value : null;
});

/**
 * Server-side language resolution, memoised per render.
 *
 * Nothing is asked up front: the `Accept-Language` header decides, unless the
 * visitor has corrected it from the account menu.
 */
export const getLocale = cache(async (): Promise<Locale> => {
  const [override, accepted] = await Promise.all([
    getLocaleOverride(),
    readHeader("accept-language"),
  ]);
  return resolveLocale(override, accepted);
});

/**
 * What this installation calls its Plex server: "Umbra for ...", "Available on
 * ...". Read when a page is drawn, so one image serves any server, and straight
 * from the process rather than through `env()`: a wording never stops a page.
 */
export function serverName(): string {
  return process.env.SERVER_NAME?.trim() || DEFAULT_SERVER_NAME;
}

export const getTranslator = cache(async (): Promise<Translator> => {
  return createTranslator(await getLocale(), serverName());
});

/** Both at once, for pages that need to pass the language down to a client component. */
export async function getI18n(): Promise<{ locale: Locale; t: Translator }> {
  const locale = await getLocale();
  return { locale, t: createTranslator(locale, serverName()) };
}
