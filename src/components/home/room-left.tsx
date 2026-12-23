import { Progress } from "@/components/ui/progress";
import type { StorageOutlook } from "@/lib/domain/storage";
import { roughly } from "@/lib/domain/storage-room";
import { formatBytes } from "@/lib/format";
import type { Translator } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";

/**
 * Public storage view: what is free, and what it comes to.
 *
 * The free space is the figure a member reads first; the total is context. Then
 * the same space in titles, because a terabyte means nothing to most members
 * and a film means something to all of them (ADR 0019).
 *
 * The bar is ink in every state. It shares its band with the notes, a
 * fundraiser among them, and an orange bar filling up near that button would
 * read as money coming in: there is no such thing here (ADR 0010). Once the
 * disk is tight, the pace says so in words. No device names, no mount points,
 * no volume layout: those are in the admin area.
 */
export async function RoomLeft({ storage }: { storage: StorageOutlook }) {
  const { t, locale } = await getI18n();
  const room = roomLine(storage, t, locale);
  const pace =
    storage.state !== "roomy" && storage.daysLeft !== null
      ? paceLine(storage.daysLeft, t)
      : null;

  return (
    <div>
      <h3 className="text-base font-medium">{t("home.diskRoom")}</h3>
      <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="umbra-figure text-primary text-7xl sm:text-8xl">
          {formatBytes(storage.availableBytes, locale)}
        </span>
        <span className="text-muted-foreground text-sm tabular-nums">
          {t("storage.freeOf", {
            total: formatBytes(storage.totalBytes, locale),
          })}
        </span>
      </p>
      <Progress
        value={Math.round(storage.usedRatio * 100)}
        // Read aloud as a percentage punctuated by the language, so the server
        // and the browser agree on it.
        locale={locale}
        aria-label={t("home.diskUsed")}
        className="mt-6 [&_[data-slot=progress-indicator]]:bg-foreground/55 [&_[data-slot=progress-track]]:bg-foreground/12"
      />
      {room || pace ? (
        <p className="mt-4 text-base text-pretty tabular-nums">
          {[room, pace].filter(Boolean).join(" ")}
        </p>
      ) : null}
    </div>
  );
}

/** The free space in titles, with whichever kinds the server can weigh. */
function roomLine(
  storage: StorageOutlook,
  t: Translator,
  locale: string,
): string | null {
  const { movies, episodes } = storage.room;
  const kinds = [
    { key: "storage.unit.movies", count: movies },
    { key: "storage.unit.episodes", count: episodes },
  ] as const;
  const number = new Intl.NumberFormat(locale);
  const list = kinds.flatMap(({ key, count }) =>
    count === null
      ? []
      : [
          t(key, {
            count: roughly(count),
            value: number.format(roughly(count)),
          }),
        ],
  );
  if (list.length === 0) return null;
  return t("storage.room", {
    list: new Intl.ListFormat(locale, { type: "disjunction" }).format(list),
  });
}

/** The pace in the unit a person would use: days up close, weeks further out. */
function paceLine(days: number, t: Translator): string {
  if (days >= 14)
    return t("storage.pace.weeks", { count: Math.round(days / 7) });
  return t("storage.pace.days", { count: Math.max(1, days) });
}
