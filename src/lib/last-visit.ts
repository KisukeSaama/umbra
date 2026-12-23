import type { Locale } from "@/lib/i18n";

/**
 * How long ago somebody last signed in, as it is said out loud: "3 hr. ago",
 * "yesterday", "7 months ago".
 *
 * One unit and never a date: the directory is read to know who is still
 * around, and the date is in the tooltip for whoever wants it.
 */
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function lastVisit(
  value: Date,
  locale: Locale,
  now: Date = new Date(),
): string {
  const elapsed = Math.max(0, now.getTime() - value.getTime());
  const say = (
    count: number,
    unit: Intl.RelativeTimeFormatUnit,
    style: "long" | "short" = "long",
  ) => {
    const text = new Intl.RelativeTimeFormat(locale, {
      numeric: "auto",
      style,
    }).format(-count, unit);
    return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
  };

  if (elapsed < HOUR)
    return say(Math.max(1, Math.floor(elapsed / MINUTE)), "minute", "short");
  if (elapsed < DAY) return say(Math.floor(elapsed / HOUR), "hour", "short");
  const days = Math.floor(elapsed / DAY);
  if (days < 14) return say(days, "day");
  if (days < 60) return say(Math.floor(days / 7), "week");
  if (days < 365) return say(Math.floor(days / 30.4), "month");
  return say(Math.floor(days / 365), "year");
}

/** Half a year without a sign-in: probably not coming back on their own. */
const QUIET_MONTHS = 6;

export function isQuiet(value: Date, now: Date = new Date()): boolean {
  const limit = new Date(now);
  limit.setMonth(limit.getMonth() - QUIET_MONTHS);
  return value < limit;
}
