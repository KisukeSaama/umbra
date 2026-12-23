import { formatDate, toDate } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";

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
  const days = daysSince(value, now);
  if (days > DATE_AFTER_DAYS) return formatDate(value, locale);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    -days,
    "day",
  );
}

function daysSince(value: Date | string, now: Date): number {
  const midnight = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  // Rounded, since a day is an hour short or long when the clocks change.
  return Math.max(
    0,
    Math.round((midnight(now) - midnight(toDate(value))) / DAY_MS),
  );
}

/**
 * The same, after "has been waiting": "since yesterday", "for 5 days".
 *
 * Whether there is a word for the day is asked of the language: French has one
 * more than English.
 */
export function waitingSince(
  value: Date | string,
  t: Translator,
  locale: Locale,
  now: Date = new Date(),
): string {
  const days = daysSince(value, now);
  const day = since(value, locale, now);
  if (days > DATE_AFTER_DAYS) return t("admin.desk.sinceDate", { day });
  return day.includes(String(days))
    ? t("admin.desk.forDays", { count: days })
    : t("admin.desk.sinceDay", { day });
}

/**
 * The same, to the minute, for what happens several times a day: "18 min ago",
 * "3 hr. ago", then the day.
 */
export function ago(
  value: Date,
  locale: Locale,
  now: Date = new Date(),
): string {
  const minutes = Math.max(
    0,
    Math.round((now.getTime() - value.getTime()) / 60_000),
  );
  if (minutes >= 24 * 60) return since(value, locale, now);
  const format = new Intl.RelativeTimeFormat(locale, { style: "short" });
  return minutes < 60
    ? format.format(-minutes, "minute")
    : format.format(-Math.floor(minutes / 60), "hour");
}
