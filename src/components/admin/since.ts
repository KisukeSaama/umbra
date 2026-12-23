import { formatDate, toDate } from "@/lib/format";
import type { Locale } from "@/lib/i18n";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Past a month nobody counts the days any more, so the date takes over. */
const DATE_AFTER_DAYS = 30;

/**
 * How long something has been waiting, as it is said: "today", "yesterday",
 * "5 days ago", then the date once counting stops helping.
 *
 * What a queue needs to know is who has waited longest, and a column of dates
 * leaves that sum to the reader. Counted in calendar days on the machine Umbra
 * runs on, so an ask from last night is yesterday's by breakfast.
 */
export function since(
  value: Date | string,
  locale: Locale,
  now: Date = new Date(),
): string {
  const midnight = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  // Rounded, since a day is an hour short or long when the clocks change.
  const days = Math.max(
    0,
    Math.round((midnight(now) - midnight(toDate(value))) / DAY_MS),
  );
  if (days > DATE_AFTER_DAYS) return formatDate(value, locale);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    -days,
    "day",
  );
}
