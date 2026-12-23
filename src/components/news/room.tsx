import type { StorageOutlook } from "@/lib/domain/storage";
import { roughly } from "@/lib/domain/storage-room";
import { formatBytes } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";

/**
 * The free space, in films when they can be weighed and in bytes otherwise.
 *
 * It never mentions the fundraiser and never stands beside it: room is not
 * something a contribution buys (ADR 0010, ADR 0019).
 */
export function Room({
  storage,
  t,
  locale,
}: {
  storage: StorageOutlook;
  t: Translator;
  locale: Locale;
}) {
  const films = storage.room.movies ? roughly(storage.room.movies) : null;
  return (
    <div>
      <p className="text-muted-foreground text-base">
        {t(films ? "news.room" : "news.room.free")}
      </p>
      <p className="umbra-figure mt-2 text-6xl sm:text-7xl">
        {films
          ? t("storage.unit.movies", {
              count: films,
              value: new Intl.NumberFormat(locale).format(films),
            })
          : formatBytes(storage.availableBytes, locale)}
      </p>
      <p className="mt-4 max-w-[40ch] text-base leading-relaxed text-pretty">
        {t(storage.state === "roomy" ? "news.room.roomy" : "news.room.tight")}
      </p>
    </div>
  );
}
