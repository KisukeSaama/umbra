/**
 * Formatting shared by the server and the browser.
 *
 * These live outside `src/lib/domain` on purpose: a client component that only
 * needs to print an amount must not pull a module that opens a database
 * connection.
 */

const BYTE_UNITS = {
  en: ["B", "KB", "MB", "GB", "TB", "PB"],
  fr: ["o", "Ko", "Mo", "Go", "To", "Po"],
} as const;

/** Short form, sized for public display: one decimal at most. */
export function formatBytes(bytes: number, locale: "en" | "fr" = "en"): string {
  const units = BYTE_UNITS[locale] ?? BYTE_UNITS.en;
  if (!Number.isFinite(bytes) || bytes <= 0) return `0 ${units[0]}`;

  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1000)),
    units.length - 1,
  );
  const value = bytes / 1000 ** exponent;
  const rounded =
    value >= 100 || exponent === 0
      ? Math.round(value)
      : Math.round(value * 10) / 10;

  return `${rounded.toLocaleString(locale === "fr" ? "fr-FR" : "en-US")} ${units[exponent]}`;
}

/** `S02E09` */
export function formatEpisodeCode(season: number, episode: number) {
  return `S${String(season).padStart(2, "0")}E${String(episode).padStart(2, "0")}`;
}

/** Runs of episodes as an indexer is searched: `S01E02-S01E05, S01E09`. */
export function formatEpisodeRuns(
  season: number,
  runs: readonly (readonly [number, number])[],
) {
  return runs
    .map(([from, to]) =>
      from === to
        ? formatEpisodeCode(season, from)
        : `${formatEpisodeCode(season, from)}-${formatEpisodeCode(season, to)}`,
    )
    .join(", ");
}

type DateLocale = "en" | "fr";

const LOCALE_TAGS: Record<DateLocale, string> = { en: "en-US", fr: "fr-FR" };

/**
 * A date-only string (`2026-09-09`) is pinned to noon UTC before it becomes a
 * `Date`, so no timezone west or east of Greenwich shifts it to the wrong day.
 */
export function toDate(value: Date | string): Date {
  return typeof value === "string" ? new Date(`${value}T12:00:00Z`) : value;
}

/**
 * Today, as a date-only key: `2026-09-09`.
 *
 * The one calendar everything is judged against. The database asks
 * `air_date <= CURRENT_DATE`, which is the day where the server stands, so a
 * page comparing an air date with an instant would read a different day for
 * part of every day: the calendar would say an episode had aired and raise a
 * task for it while the page still called it scheduled. Both sides ask the
 * same question of the same clock.
 */
export function dayKey(value: Date = new Date()): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** `9 Sept 2026`, or the long month when the date is the point of the line. */
export function formatDate(
  value: Date | string,
  locale: DateLocale = "en",
  month: "short" | "long" = "short",
): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    day: "numeric",
    month,
    year: "numeric",
  }).format(toDate(value));
}

/**
 * A date taken apart, for a line that sets the day large and the rest under
 * it: `{ day: "9", month: "Sept", year: "2026" }`.
 */
export function dateParts(
  value: Date | string,
  locale: DateLocale = "en",
): { day: string; month: string; year: string } {
  const date = toDate(value);
  const tag = LOCALE_TAGS[locale];
  return {
    day: new Intl.DateTimeFormat(tag, { day: "numeric" }).format(date),
    month: new Intl.DateTimeFormat(tag, { month: "long" }).format(date),
    year: new Intl.DateTimeFormat(tag, { year: "numeric" }).format(date),
  };
}

/**
 * A broadcast day taken apart, for a calendar tile: `{ weekday: "Tue",
 * day: "9", month: "Sept" }`.
 */
export function airDayParts(
  value: Date | string,
  locale: DateLocale = "en",
): { weekday: string; day: string; month: string } {
  const date = toDate(value);
  const tag = LOCALE_TAGS[locale];
  return {
    weekday: new Intl.DateTimeFormat(tag, { weekday: "short" }).format(date),
    day: new Intl.DateTimeFormat(tag, { day: "numeric" }).format(date),
    month: new Intl.DateTimeFormat(tag, { month: "short" }).format(date),
  };
}

/** `9 Sept 2026, 10:23`: job runs and history entries. */
export function formatDateTime(value: Date, locale: DateLocale = "en"): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

/** `Tue 9 Sept`: a broadcast day, close enough not to need its year. */
export function formatAirDate(
  value: Date | string,
  locale: DateLocale = "en",
): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(toDate(value));
}

/** Minutes as people say them: `1 h 58`, `45 min`. The same in both languages. */
export function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0
    ? `${hours} h`
    : `${hours} h ${String(rest).padStart(2, "0")}`;
}
