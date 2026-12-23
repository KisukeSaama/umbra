import type { Locale } from "@/lib/i18n";

/**
 * How long ago, in the one unit that says it: days for a month, then months,
 * then years. Beside a delete button "three months ago" decides, and a date
 * leaves the subtraction to the reader.
 *
 * It takes whole days rather than a date, counted once on the server, so the
 * page and its hydration cannot disagree around midnight.
 */
export function ago(days: number, locale: Locale): string {
  if (days <= 30)
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
      -days,
      "day",
    );
  // "1 month ago" and never "last month", which on the 2nd is two days ago.
  const format = new Intl.RelativeTimeFormat(locale);
  if (days < 365)
    return format.format(-Math.max(1, Math.round(days / 30.4)), "month");
  return format.format(-Math.round(days / 365), "year");
}
