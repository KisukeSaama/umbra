import { EpisodeCell } from "@/components/admin/series/episode-cell";
import { episodeMoves } from "@/components/admin/season-item";
import { formatDate, formatEpisodeCode } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";
import { searchLinksFor, type SearchSiteView } from "@/lib/search-sites";
import {
  stripCells,
  type EpisodeMark,
  type StripCell,
  type TrackedEpisode,
  type TrackedSeason,
} from "@/lib/tracker";
import { cn } from "@/lib/utils";

/** One size for every mark, so a season is as long as it is. */
const CELL =
  "grid h-6 min-w-6 place-items-center rounded-[5px] px-1 text-xs tabular-nums";
/** Where some of them are pressed, on a screen that is touched. */
const PRESSED =
  "pointer-coarse:h-9 pointer-coarse:min-w-8 pointer-coarse:rounded-md";

/** The one colour is on what is missing; the rest is ink, more or less there. */
const MARKS: Record<EpisodeMark, string> = {
  here: "bg-foreground/9 text-foreground/75",
  missing: "bg-primary text-primary-foreground font-semibold",
  aside: "text-muted-foreground inset-ring-border inset-ring line-through",
  unread: "text-muted-foreground inset-ring-border inset-ring",
  coming:
    "text-muted-foreground border-muted-foreground/45 border border-dashed",
};

/**
 * One season, drawn: a cell per episode.
 *
 * The figure in a cell is its number; its title and its date are under the
 * pointer, and read out for whoever cannot see it. A missing one is a button,
 * since it is the only one there is something to do about.
 */
export function SeasonStrip({
  show,
  season,
  sites,
  t,
  locale,
}: {
  show: { title: string };
  season: TrackedSeason;
  sites: SearchSiteView[];
  t: Translator;
  locale: Locale;
}) {
  const pressed = season.episodes.some(({ taskId }) => taskId);
  const size = cn(CELL, pressed && PRESSED);
  return (
    <div className="flex items-start gap-2">
      <p
        className={cn(
          "text-muted-foreground w-6 shrink-0 pt-0.5 text-sm tabular-nums",
          pressed && "pointer-coarse:pt-2",
        )}
        aria-label={t("report.season", { number: season.number })}
      >
        {t("admin.series.season", { number: season.number })}
      </p>
      <ol className="flex min-w-0 flex-wrap gap-[3px]">
        {stripCells(season.episodes).map((cell) => {
          const words = describe(cell, t, locale);
          const [only] = cell.episodes;
          return (
            <li
              key={cell.from}
              className="transition-opacity data-leaving:opacity-30"
            >
              {cell.episodes.length === 1 && only.taskId ? (
                <EpisodeCell
                  number={only.number}
                  words={words}
                  links={searchLinksFor(sites, {
                    kind: "tv",
                    title: show.title,
                    season: only.season,
                    episode: only.number,
                  })}
                  moves={episodeMoves(only.taskId, t)}
                  className={cn(size, MARKS.missing)}
                />
              ) : (
                <span title={words} className={cn(size, MARKS[cell.mark])}>
                  <span aria-hidden>
                    {cell.from === cell.to
                      ? cell.from
                      : `${cell.from}-${cell.to}`}
                  </span>
                  <span className="sr-only">{words}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const MARK_KEYS = {
  here: "admin.series.mark.here",
  missing: "admin.series.mark.missing",
  aside: "admin.series.mark.aside",
  unread: "admin.series.mark.unread",
  coming: "admin.series.mark.coming",
} as const;

/** `S02E04 · Le chapitre 4 · 7 déc. 2026 · manquant` */
function describe(cell: StripCell, t: Translator, locale: Locale): string {
  if (cell.episodes.length === 1)
    return [
      episodeWords(cell.episodes[0], locale),
      t(MARK_KEYS[cell.mark]),
    ].join(" · ");
  const season = cell.episodes[0].season;
  return `${formatEpisodeCode(season, cell.from)}-${formatEpisodeCode(season, cell.to)} · ${t(MARK_KEYS[cell.mark])}`;
}

/** An episode by its number, its title and its date, as far as they exist. */
export function episodeWords(episode: TrackedEpisode, locale: Locale): string {
  return [
    formatEpisodeCode(episode.season, episode.number),
    episode.title,
    episode.airDate ? formatDate(episode.airDate, locale) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
