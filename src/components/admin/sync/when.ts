import { ago } from "@/components/admin/since";
import type { Locale, Translator } from "@/lib/i18n";

/** "18 min ago", and "just now" under a minute, which nobody counts. */
export function when(
  value: Date,
  t: Translator,
  locale: Locale,
  now: Date,
): string {
  return now.getTime() - value.getTime() < 60_000
    ? t("admin.sync.justNow")
    : ago(value, locale, now);
}
