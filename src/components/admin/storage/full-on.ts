import { fillsOn } from "@/lib/desk";
import type { Locale } from "@/lib/i18n";

/** Closer than this the day is worth naming, further the month is enough. */
const NAMED_DAY_WITHIN = 45;

/**
 * The day the disk is full, and how it is said: "3 janvier", "mars 2027".
 *
 * The desk and the storage page both say it, from the same measurement and in
 * the same words. Null when it is too far to be more than a guess.
 */
export function fullOn(
  daysLeft: number | null,
  measuredAt: Date | null,
  locale: Locale,
): { at: number; label: string; said: string } | null {
  const date = measuredAt ? fillsOn(daysLeft, measuredAt) : null;
  if (!date) return null;
  const near = daysLeft! <= NAMED_DAY_WITHIN;
  const label = new Intl.DateTimeFormat(
    locale,
    near
      ? { day: "numeric", month: "long" }
      : { month: "long", year: "numeric" },
  ).format(date);
  return {
    at: date.getTime(),
    label,
    // French puts its article in front of a day and nothing before a month.
    said: near && locale === "fr" ? `le ${label}` : label,
  };
}
