import { QueueRow } from "@/components/admin/queue-row";
import type { RowMove } from "@/components/admin/row-actions";
import { since } from "@/components/admin/since";
import { runsOf } from "@/lib/desk";
import type { OpenSeason } from "@/lib/domain/series";
import { formatDate, formatEpisodeRuns } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { searchLinksFor, type SearchSiteView } from "@/lib/search-sites";

/**
 * Episodes aired and missing, as one errand.
 *
 * One line per season, since that is what is searched for. Nothing has to be
 * pressed when they are found: the sync closes each one as it lands. Saying so
 * by hand, or letting one go, is in the menu while there is a single episode,
 * and on the tracker's own page when there are several.
 */
export async function SeasonItem({
  season,
  searchSites,
}: {
  season: OpenSeason;
  searchSites: SearchSiteView[];
}) {
  const { t, locale } = await getI18n();
  const { episodes, seasonNumber } = season;
  const only = episodes.length === 1 ? episodes[0] : null;

  return (
    <QueueRow
      media={{ ...season, kind: "tv" }}
      facts={<span className="font-mono text-[0.9em]">{codes(season)}</span>}
      meta={
        season.airDate ? (
          <time
            dateTime={season.airDate}
            title={formatDate(season.airDate, locale)}
          >
            {t("admin.episodes.airedSince", {
              when: since(season.airDate, locale),
            })}
          </time>
        ) : null
      }
      actions={{
        links: searchLinksFor(searchSites, {
          kind: "tv",
          title: season.title,
          season: seasonNumber,
          episode: only?.number,
        }),
        menu: only ? episodeMoves(only.taskId, t) : [],
        open: only
          ? undefined
          : { href: "/admin/series#tasks", label: t("admin.row.episodes") },
      }}
    />
  );
}

/** The episodes of a season as an indexer spells them. */
export function codes(season: OpenSeason): string {
  return formatEpisodeRuns(
    season.seasonNumber,
    runsOf(season.episodes.map(({ number }) => number)),
  );
}

/** What can be said by hand of one episode the tracker is waiting for. */
export function episodeMoves(
  taskId: string,
  t: Awaited<ReturnType<typeof getI18n>>["t"],
): RowMove[] {
  const url = `/api/admin/episodes/tasks/${taskId}`;
  return [
    { label: t("admin.episodes.done"), url, body: { status: "done" } },
    { label: t("admin.episodes.dismiss"), url, body: { status: "dismissed" } },
  ];
}
