import Link from "@/components/link";

import { episodeMoves } from "@/components/admin/season-item";
import {
  episodeWords,
  SeasonStrip,
} from "@/components/admin/series/season-strip";
import {
  ShowActions,
  type MissingEpisode,
} from "@/components/admin/series/show-actions";
import { since } from "@/components/admin/since";
import { Poster } from "@/components/poster";
import type { TrackerShow } from "@/lib/domain/series";
import { formatDate, formatEpisodeCode } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";
import { searchLinksFor, type SearchSiteView } from "@/lib/search-sites";
import {
  broadcastDay,
  drawnSeasons,
  nextBroadcast,
  searchAims,
  showState,
} from "@/lib/tracker";
import { cn } from "@/lib/utils";

/** Seasons drawn before the rest folds behind a line. */
const SEASONS_SHOWN = 3;

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * One show: what it is, its season drawn, when it goes on, and what to do.
 *
 * On a wide screen the late ones are lines of a table: the strips start at one
 * place and the search is pressed at one place. A show that lacks nothing has
 * no search to offer, so its strip goes under its name and two of them share
 * the width.
 */
export function ShowRow({
  show,
  sites,
  day,
  t,
  locale,
}: {
  show: TrackerShow;
  sites: SearchSiteView[];
  day: string;
  t: Translator;
  locale: Locale;
}) {
  const late = show.missing > 0;
  const seasons = drawnSeasons(show.seasons, day);
  const next = nextBroadcast(show.seasons, day);
  const state = showState(show.providerStatus, show.enabled);
  const upcoming = next?.airDate
    ? {
        day: broadcastDay(next.airDate, day, locale),
        code: formatEpisodeCode(next.season, next.number),
      }
    : null;
  const href = `/title/tv/${show.providerId}`;

  const aims = searchAims(seasons).map(({ season, episode }) => ({
    code:
      episode === null ? `S${pad(season)}` : formatEpisodeCode(season, episode),
    links: searchLinksFor(sites, {
      kind: "tv",
      title: show.title,
      season,
      episode,
    }),
  }));
  const missing = seasons.flatMap(({ episodes }) =>
    episodes.flatMap((episode): MissingEpisode[] =>
      episode.taskId
        ? [
            {
              code: formatEpisodeCode(episode.season, episode.number),
              words: episodeWords(episode, locale)
                .split(" · ")
                .slice(1)
                .join(" · "),
              links: searchLinksFor(sites, {
                kind: "tv",
                title: show.title,
                season: episode.season,
                episode: episode.number,
              }),
              moves: episodeMoves(episode.taskId, t),
            },
          ]
        : [],
    ),
  );

  const strips = seasons.map((season) => (
    <SeasonStrip
      key={season.number}
      show={show}
      season={season}
      sites={sites}
      t={t}
      locale={locale}
    />
  ));

  return (
    <li
      className={cn(
        "relative grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-4 transition-opacity duration-(--motion-turn) data-leaving:opacity-40 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto_auto]",
        late
          ? "gap-y-3 py-4 xl:grid-cols-[2.5rem_12.5rem_minmax(0,1fr)_5rem_auto] xl:gap-x-5 2xl:grid-cols-[2.5rem_20rem_minmax(0,1fr)_5rem_auto]"
          : "border-border/60 content-start gap-y-1.5 border-b py-3",
      )}
    >
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden
        className={cn(!late && "row-span-2 self-start")}
      >
        <Poster
          src={show.posterUrl}
          alt={show.title}
          captioned
          sizes="2.5rem"
          className="rounded-md"
        />
      </Link>

      <div className="min-w-0 max-sm:pr-11">
        <p className="line-clamp-2 text-base leading-snug font-medium">
          <Link
            href={href}
            className="focus-visible:ring-ring rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3"
          >
            {show.title}
          </Link>
          {late && state !== "airing" ? (
            <span className="text-muted-foreground ml-2 text-sm font-normal">
              {t(`admin.series.state.${state}`)}
            </span>
          ) : null}
        </p>
        <p className="text-muted-foreground text-sm">
          {late ? (
            <>
              <span className="text-primary font-medium">
                {t("admin.series.missing", { count: show.missing })}
              </span>
              {show.missingSince ? (
                <time
                  dateTime={show.missingSince}
                  title={formatDate(show.missingSince, locale)}
                >
                  {" · "}
                  {since(show.missingSince, locale)}
                </time>
              ) : null}
            </>
          ) : (
            <>
              {t(`admin.series.state.${state}`)}
              {upcoming ? (
                <span className="sm:hidden">
                  {` · ${upcoming.day} ${upcoming.code}`}
                </span>
              ) : null}
            </>
          )}
        </p>
      </div>

      <div
        className={cn(
          "space-y-1.5",
          late
            ? "max-sm:col-span-full sm:max-xl:order-last sm:max-xl:col-span-3 sm:max-xl:col-start-2"
            : "col-start-2 sm:order-last sm:col-span-3",
        )}
      >
        {strips.slice(0, SEASONS_SHOWN)}
        {strips.length > SEASONS_SHOWN ? (
          <details className="group/more">
            <summary className="text-muted-foreground hover:text-foreground focus-visible:ring-ring w-fit rounded-sm text-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 group-open/more:hidden pointer-coarse:py-2.5">
              {t("admin.series.moreSeasons", {
                count: strips.length - SEASONS_SHOWN,
              })}
            </summary>
            <div className="space-y-1.5">{strips.slice(SEASONS_SHOWN)}</div>
          </details>
        ) : null}
        {strips.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {t("admin.series.noEpisodes")}
          </p>
        ) : null}
      </div>

      <p
        className={cn(
          "text-sm leading-snug",
          late
            ? "max-sm:col-span-full max-sm:flex max-sm:gap-2 max-sm:empty:hidden"
            : "text-right max-sm:hidden",
        )}
      >
        {upcoming && next ? (
          <>
            <span className="sr-only">{t("admin.series.next")} </span>
            <time
              dateTime={next.airDate!}
              title={episodeWords(next, locale)}
              className="block"
            >
              {upcoming.day}
            </time>
            <span className="text-muted-foreground font-mono text-xs">
              {upcoming.code}
            </span>
          </>
        ) : null}
      </p>

      <ShowActions
        title={show.title}
        facts={[
          t(
            show.fromRequest
              ? "admin.series.fromRequest"
              : "admin.series.manual",
          ),
          show.lastSyncedAt
            ? t("admin.series.readOn", {
                date: formatDate(show.lastSyncedAt, locale),
              })
            : t("admin.series.neverRead"),
        ].join(" · ")}
        aims={late ? aims : []}
        missing={missing}
        menu={[
          {
            label: t(
              show.enabled ? "admin.series.pause" : "admin.series.resume",
            ),
            url: `/api/admin/series/${show.id}`,
            body: { enabled: !show.enabled },
          },
          {
            label: t("admin.series.remove"),
            url: `/api/admin/series/${show.id}`,
            method: "DELETE",
            confirm: t("admin.series.removeConfirm", { title: show.title }),
            done: t("admin.series.removed"),
          },
        ]}
      />
    </li>
  );
}
