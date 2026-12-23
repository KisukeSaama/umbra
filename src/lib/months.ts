/**
 * Months, as the journal files things under them.
 *
 * A month is a key, `2026-12`, read on the clock of the machine Umbra runs on,
 * the same one every date on the page is printed with.
 */

/**
 * How long a row of `library_arrival` is kept. The sync writes nothing older and
 * housekeeping sweeps what has become so: one figure, or each cycle would write
 * the whole library for the next step to delete.
 */
const ARRIVAL_RETENTION_DAYS = 45;

/** The oldest arrival worth a row. */
export function oldestArrivalKept(now = new Date()): Date {
  return new Date(now.getTime() - ARRIVAL_RETENTION_DAYS * 86_400_000);
}

export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthStart(key: string): Date {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month - 1, 1);
}

/** The first instant that is no longer in the month. */
export function monthEnd(key: string): Date {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month, 1);
}

/** The month of `now` and the ones before it, newest first. */
export function monthsBack(now: Date, count: number): string[] {
  return Array.from({ length: count }, (_, index) =>
    monthKey(new Date(now.getFullYear(), now.getMonth() - index, 1)),
  );
}

/** Whether every arrival of the month is still there to be counted. */
export function isWithinRetention(key: string, now: Date): boolean {
  const oldestKept = oldestArrivalKept(now).getTime();
  return monthStart(key).getTime() >= oldestKept;
}

/**
 * The month as a heading: `Décembre`, with its year once it is not this one.
 */
export function monthName(
  key: string,
  locale: "en" | "fr",
  now: Date,
): { month: string; year: string | null } {
  const start = monthStart(key);
  const name = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", {
    month: "long",
  }).format(start);
  return {
    month: name.charAt(0).toLocaleUpperCase(locale) + name.slice(1),
    year:
      start.getFullYear() === now.getFullYear()
        ? null
        : String(start.getFullYear()),
  };
}
