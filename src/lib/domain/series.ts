import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  or,
  sql,
} from "drizzle-orm";

import { db } from "@/lib/db";
import {
  episodeTasks,
  episodes,
  libraryItems,
  media,
  mediaRequests,
  trackedSeries,
  type EpisodeStatus,
} from "@/lib/db/schema";
import { ensureMedia } from "@/lib/domain/catalog";
import { alternateCutOf } from "@/lib/domain/cuts";
import { alternateCutFor, containsPattern } from "@/lib/domain/library";
import { followedSeriesKeys } from "@/lib/domain/taste";
import {
  ConflictError,
  NotFoundError,
  isServiceWideFailure,
} from "@/lib/errors";
import { dayKey } from "@/lib/format";
import { isRunning } from "@/lib/providers/metadata";
import { tmdbProvider } from "@/lib/providers/tmdb";
import { posterUrl } from "@/lib/tmdb-images";
import {
  ENDED_STATUSES,
  markOf,
  seasonsOf,
  type TrackedEpisode,
  type TrackedSeason,
  type TrackerFilter,
} from "@/lib/tracker";
import { episodesInWeek, today, weekStatus } from "@/lib/week";

/**
 * Series Tracker.
 *
 * Three deliberately separate operations:
 *  - `trackSeries`: put a show under watch;
 *  - `syncSeriesEpisodes`: pull the broadcast calendar from the provider;
 *  - `reconcileEpisodes`: compare that calendar with what is actually on the
 *    server, and derive the work to be done.
 *
 * Reconciliation depends on no schedule: it compares dates against "now".
 * Umbra can therefore stay down for days and catch up entirely on the next run
 * (see `docs/architecture.md`).
 */

/**
 * Puts a show under watch.
 *
 * Refused for a re-cut. What the server holds is renumbered by whoever made the
 * edit, so no provider calendar lines up with it: tracking one pulls a thousand
 * broadcasts for a hundred files and opens a task for each of the others. A
 * re-cut is looked after by hand, through reports, and this is the one door
 * every way into the tracker goes through: the administration, an accepted
 * request, a report taken up.
 */
export async function trackSeries(providerId: string) {
  if (await alternateCutFor("tv", providerId))
    throw new ConflictError("error.seriesIsCut");

  const details = await tmdbProvider.seriesDetails(providerId);
  const mediaId = await ensureMedia(details.summary);

  const [series] = await db()
    .insert(trackedSeries)
    .values({ mediaId, providerStatus: details.status })
    .onConflictDoUpdate({
      target: trackedSeries.mediaId,
      set: { enabled: true, providerStatus: details.status },
    })
    .returning({ id: trackedSeries.id });

  await syncSeriesEpisodes(series.id, providerId);
  return series.id;
}

export async function setSeriesEnabled(seriesId: string, enabled: boolean) {
  const [row] = await db()
    .update(trackedSeries)
    .set({ enabled })
    .where(eq(trackedSeries.id, seriesId))
    .returning({ id: trackedSeries.id });
  if (!row) throw new NotFoundError("error.seriesNotFound");
  return row;
}

/**
 * Takes a series off the watch for good, with its calendar and its tasks.
 *
 * Allowed whatever brought the series in. An accepted request is marked as
 * dropped in the same transaction, so `trackAcceptedSeries` does not put the
 * series back on the next cycle; accepting a request for it again does.
 */
export async function untrackSeries(seriesId: string) {
  return db().transaction(async (tx) => {
    const [row] = await tx
      .delete(trackedSeries)
      .where(eq(trackedSeries.id, seriesId))
      .returning({ id: trackedSeries.id, mediaId: trackedSeries.mediaId });
    if (!row) throw new NotFoundError("error.seriesNotFound");

    await tx
      .update(mediaRequests)
      .set({ untrackedAt: new Date() })
      .where(
        and(
          eq(mediaRequests.mediaId, row.mediaId),
          eq(mediaRequests.status, "accepted"),
        ),
      );
    return { id: row.id };
  });
}

/**
 * Pulls seasons and episodes from the provider.
 *
 * Idempotent: an episode is identified by (series, season, number), so running
 * the sync again updates instead of duplicating.
 */
export async function syncSeriesEpisodes(seriesId: string, providerId: string) {
  const details = await tmdbProvider.seriesDetails(providerId);

  // Specials (season 0) take no part in release tracking.
  const seasons = details.seasons.filter((season) => season.seasonNumber > 0);
  let count = 0;

  for (const season of seasons) {
    const seasonEpisodes = await tmdbProvider.seasonEpisodes(
      providerId,
      season.seasonNumber,
    );
    if (seasonEpisodes.length === 0) continue;
    const numbers = seasonEpisodes.map((episode) => episode.episodeNumber);

    await db()
      .insert(episodes)
      .values(
        seasonEpisodes.map((episode) => ({
          seriesId,
          seasonNumber: episode.seasonNumber,
          episodeNumber: episode.episodeNumber,
          providerEpisodeId: episode.providerEpisodeId,
          title: episode.title,
          airDate: episode.airDate,
        })),
      )
      .onConflictDoUpdate({
        target: [
          episodes.seriesId,
          episodes.seasonNumber,
          episodes.episodeNumber,
        ],
        set: {
          title: sql`excluded.title`,
          airDate: sql`excluded.air_date`,
          providerEpisodeId: sql`excluded.provider_episode_id`,
          updatedAt: new Date(),
        },
      });
    /*
     * A provider that renumbers a season, or drops an episode it had
     * announced, leaves a row behind. Nothing ever aired under that number, so
     * it would sit as `aired_missing` with a task open against it for good.
     *
     * Scoped to the seasons that just answered, and never to the ones that did
     * not: a season whose call failed or came back empty keeps everything it
     * had rather than being taken as an answer of "no episodes".
     */
    await db()
      .delete(episodes)
      .where(
        and(
          eq(episodes.seriesId, seriesId),
          eq(episodes.seasonNumber, season.seasonNumber),
          notInArray(episodes.episodeNumber, numbers),
        ),
      );

    count += seasonEpisodes.length;
  }

  /*
   * A finished show stays tracked but stops asking for attention, and a show
   * that comes back starts again. Written only when the provider's own answer
   * changes, though: writing it on every sync overruled the administrator, who
   * could turn an ended series back on and find it off twelve hours later.
   */
  await db()
    .update(trackedSeries)
    .set({
      lastSyncedAt: new Date(),
      providerStatus: details.status,
      enabled: sql`CASE
        WHEN ${trackedSeries.providerStatus} IS DISTINCT FROM ${details.status}
        THEN ${isRunning(details)}
        ELSE ${trackedSeries.enabled}
      END`,
    })
    .where(eq(trackedSeries.id, seriesId));

  return count;
}

/**
 * Compares known episodes with the server library.
 *
 * An episode becomes:
 *  - `available` when it is on the server (and its task closes itself);
 *  - `aired_missing` when its broadcast date has passed and it is absent;
 *  - `scheduled` otherwise.
 */
export async function reconcileEpisodes(): Promise<{
  available: number;
  missing: number;
  tasksOpened: number;
}> {
  // 1. What is on the server, matched by (show key, season, number).
  const availableResult = await db().execute(sql`
    UPDATE episode AS e
       SET plex_available = TRUE,
           plex_checked_at = now(),
           status = 'available',
           updated_at = now()
      FROM tracked_series AS s
      JOIN library_item AS l
        ON l.grandparent_rating_key = s.plex_rating_key
       AND l.kind = 'episode'
     WHERE e.series_id = s.id
       AND l.season_number = e.season_number
       AND l.episode_number = e.episode_number
       AND e.plex_available = FALSE
  `);

  /*
   * 2. What the server no longer holds.
   *
   * Without this, presence is a one-way door: an episode marked available
   * stays available even after its file is deleted, so the gap never reappears
   * in the calendar, no task is raised, and a report saying the series is
   * behind could resolve itself against a calendar that claims everything is
   * there.
   *
   * Only for a series whose entry on the server is known, and read as an
   * absence from the index rather than as an answer from the server: a sync
   * that failed leaves the index as it was, so nothing here flips.
   */
  await db().execute(sql`
    UPDATE episode AS e
       SET plex_available = FALSE,
           plex_checked_at = now(),
           status = CASE
             WHEN e.air_date IS NOT NULL AND e.air_date <= CURRENT_DATE
             THEN 'aired_missing'
             ELSE 'scheduled'
           END,
           updated_at = now()
      FROM tracked_series AS s
     WHERE e.series_id = s.id
       AND e.plex_available = TRUE
       AND s.plex_rating_key IS NOT NULL
       AND NOT EXISTS (
             SELECT 1
               FROM library_item AS l
              WHERE l.grandparent_rating_key = s.plex_rating_key
                AND l.kind = 'episode'
                AND l.season_number = e.season_number
                AND l.episode_number = e.episode_number
           )
  `);

  // 3. What has aired but is absent. No dependency on when this runs: an
  //    episode released during downtime is caught on the next pass.
  const missingResult = await db().execute(sql`
    UPDATE episode AS e
       SET status = 'aired_missing',
           plex_checked_at = now(),
           updated_at = now()
     WHERE e.plex_available = FALSE
       AND e.air_date IS NOT NULL
       AND e.air_date <= CURRENT_DATE
       AND e.status <> 'aired_missing'
  `);

  // 4. One task per missing episode. `ON CONFLICT DO NOTHING` on the episode
  //    key means a rerun never creates a duplicate.
  const openedResult = await db().execute(sql`
    INSERT INTO episode_task (episode_id)
    SELECT e.id
      FROM episode AS e
      JOIN tracked_series AS s ON s.id = e.series_id
     WHERE e.status = 'aired_missing'
       AND s.enabled = TRUE
    ON CONFLICT (episode_id) DO NOTHING
  `);

  // 5. Tasks whose episode has arrived close themselves.
  await db().execute(sql`
    UPDATE episode_task AS t
       SET status = 'done',
           completed_at = now()
      FROM episode AS e
     WHERE t.episode_id = e.id
       AND t.status = 'open'
       AND e.plex_available = TRUE
  `);

  /*
   * 6. A task whose episode has gone away again opens back up.
   *
   * There is one task per episode for the life of that episode, so a closed
   * one is the only thing that can carry the shortfall a second time. A task
   * the administration dismissed is left alone: that was an answer, and this
   * is not the place to argue with it.
   */
  await db().execute(sql`
    UPDATE episode_task AS t
       SET status = 'open',
           completed_at = NULL
      FROM episode AS e
      JOIN tracked_series AS s ON s.id = e.series_id
     WHERE t.episode_id = e.id
       AND t.status = 'done'
       AND e.status = 'aired_missing'
       AND s.enabled = TRUE
  `);

  return {
    available: availableResult.count ?? 0,
    missing: missingResult.count ?? 0,
    tasksOpened: openedResult.count ?? 0,
  };
}

export type UpcomingEpisode = {
  /** The series' TMDB id, which is what its title page is addressed by. */
  providerId: string;
  seriesTitle: string;
  posterPath: string | null;
  seasonNumber: number;
  episodeNumber: number;
  episodeTitle: string | null;
  airDate: string | null;
  status: EpisodeStatus;
};

/** How many of a member's recent shows the week asks the provider about. */
const WATCHED_SHOWS = 8;

/**
 * The week of the shows a member is on, whether or not anybody asked for them.
 *
 * The tracker only knows the series that came in through a request, so reading
 * the week from it would answer "what happened to what was asked for", which is
 * not the question. This starts from the member's recent history, read live
 * and dropped with the render, and asks the provider for the last and the next
 * broadcast of each show. The server index then says which of them are here.
 *
 * One provider call per show, answered by the gateway's cache after the first.
 * A show the provider does not answer for is left out, never the card.
 *
 * So is a re-cut. The media server matches one to the series it was cut from,
 * so the provider answers with the broadcasts of the original, numbered in an
 * order the edit does not follow: "episode 812 aired, not on Kisuflix" about a
 * series that is here whole. Its name against the provider's says which it is,
 * with both already in hand.
 */
export async function watchingThisWeek(
  accountId: string,
  language?: string,
  limit = 5,
): Promise<UpcomingEpisode[]> {
  const keys = (await followedSeriesKeys(accountId)).slice(0, WATCHED_SHOWS);
  if (keys.length === 0) return [];

  const shows = await db()
    .select({
      ratingKey: libraryItems.ratingKey,
      tmdbId: libraryItems.tmdbId,
      title: libraryItems.title,
      posterPath: libraryItems.posterPath,
    })
    .from(libraryItems)
    .where(
      and(
        inArray(libraryItems.ratingKey, keys),
        eq(libraryItems.kind, "show"),
        isNotNull(libraryItems.tmdbId),
        // A re-cut has no calendar, and one the server matched to the wrong
        // series would bring that series' calendar along.
        isNull(libraryItems.cutProviderId),
      ),
    );

  const day = today();
  const found = (
    await Promise.all(
      shows.map(async (show) => {
        try {
          const details = await tmdbProvider.seriesDetails(
            show.tmdbId as string,
            language,
          );
          const cut = alternateCutOf(show.title, [
            details.summary.title,
            details.summary.originalTitle,
          ]);
          if (cut) return [];
          return episodesInWeek(details, day).map((episode) => ({
            showKey: show.ratingKey,
            providerId: show.tmdbId as string,
            seriesTitle: details.summary.title,
            posterPath: details.summary.posterPath ?? show.posterPath,
            episode,
          }));
        } catch (error) {
          console.warn(
            `[series] week unavailable tmdbId=${show.tmdbId}`,
            error,
          );
          return [];
        }
      }),
    )
  ).flat();
  if (found.length === 0) return [];

  const present = await db()
    .select({
      showKey: libraryItems.grandparentRatingKey,
      seasonNumber: libraryItems.seasonNumber,
      episodeNumber: libraryItems.episodeNumber,
    })
    .from(libraryItems)
    .where(
      and(
        eq(libraryItems.kind, "episode"),
        or(
          ...found.map(({ showKey, episode }) =>
            and(
              eq(libraryItems.grandparentRatingKey, showKey),
              eq(libraryItems.seasonNumber, episode.seasonNumber),
              eq(libraryItems.episodeNumber, episode.episodeNumber),
            ),
          ),
        ),
      ),
    );
  const here = new Set(
    present.map(
      (row) => `${row.showKey}:${row.seasonNumber}:${row.episodeNumber}`,
    ),
  );

  return found
    .map(({ showKey, providerId, seriesTitle, posterPath, episode }) => ({
      providerId,
      seriesTitle,
      posterPath,
      seasonNumber: episode.seasonNumber,
      episodeNumber: episode.episodeNumber,
      episodeTitle: episode.title,
      airDate: episode.airDate,
      status: weekStatus(
        episode.airDate ?? day,
        here.has(`${showKey}:${episode.seasonNumber}:${episode.episodeNumber}`),
        day,
      ),
    }))
    .sort((a, b) => (a.airDate ?? "").localeCompare(b.airDate ?? ""))
    .slice(0, limit);
}

/**
 * Next broadcasts of tracked shows: the server's own calendar.
 *
 * What the home page falls back on when nothing a member watches airs this
 * week, so the card still carries the week the server is preparing for.
 */
export async function upcomingEpisodes(limit = 8): Promise<UpcomingEpisode[]> {
  return db()
    .select({
      providerId: media.providerId,
      seriesTitle: media.title,
      posterPath: media.posterPath,
      seasonNumber: episodes.seasonNumber,
      episodeNumber: episodes.episodeNumber,
      episodeTitle: episodes.title,
      airDate: episodes.airDate,
      status: episodes.status,
    })
    .from(episodes)
    .innerJoin(trackedSeries, eq(trackedSeries.id, episodes.seriesId))
    .innerJoin(media, eq(media.id, trackedSeries.mediaId))
    .where(
      and(
        eq(trackedSeries.enabled, true),
        eq(episodes.plexAvailable, false),
        sql`${episodes.airDate} IS NOT NULL`,
        sql`${episodes.airDate} >= CURRENT_DATE - INTERVAL '7 days'`,
      ),
    )
    .orderBy(asc(episodes.airDate))
    .limit(limit);
}

/** A tracked show as the tracker draws it. */
export type TrackerShow = {
  id: string;
  title: string;
  providerId: string;
  posterUrl: string | null;
  enabled: boolean;
  providerStatus: string | null;
  lastSyncedAt: Date | null;
  /** Somebody asked for it, as opposed to added by hand. */
  fromRequest: boolean;
  /** Episodes with an open task, and when the first of them aired. */
  missing: number;
  missingSince: string | null;
  seasons: TrackedSeason[];
};

/** The open tasks of each show: what makes one late. */
function gaps() {
  return db()
    .select({
      seriesId: episodes.seriesId,
      missing: sql<number>`count(*)::int`.as("missing"),
      since: sql<string | null>`min(${episodes.airDate})::text`.as("since"),
    })
    .from(episodeTasks)
    .innerJoin(episodes, eq(episodes.id, episodeTasks.episodeId))
    .where(eq(episodeTasks.status, "open"))
    .groupBy(episodes.seriesId)
    .as("gaps");
}

/** The filters as SQL. The words for each show are `showState`'s. */
const trackerState = sql<string>`CASE
  WHEN ${inArray(trackedSeries.providerStatus, [...ENDED_STATUSES])} THEN 'ended'
  WHEN NOT ${trackedSeries.enabled} THEN 'paused'
  ELSE 'airing'
END`;

function trackerSearch(terms: string[]) {
  return and(
    ...terms.map((term) => {
      const pattern = containsPattern(term);
      return or(
        ilike(media.title, pattern),
        ilike(media.originalTitle, pattern),
        eq(media.providerId, term),
      );
    }),
  );
}

/** How many tracked shows each filter holds, among those the search finds. */
export async function countTracker(
  terms: string[] = [],
): Promise<Record<TrackerFilter, number>> {
  const late = gaps();
  const [row] = await db()
    .select({
      all: sql<number>`count(*)::int`,
      behind: sql<number>`count(${late.seriesId})::int`,
      airing: sql<number>`(count(*) FILTER (WHERE ${trackerState} = 'airing'))::int`,
      ended: sql<number>`(count(*) FILTER (WHERE ${trackerState} = 'ended'))::int`,
      paused: sql<number>`(count(*) FILTER (WHERE ${trackerState} = 'paused'))::int`,
    })
    .from(trackedSeries)
    .innerJoin(media, eq(media.id, trackedSeries.mediaId))
    .leftJoin(late, eq(late.seriesId, trackedSeries.id))
    .where(trackerSearch(terms));
  return row;
}

/**
 * One page of the tracker: the shows, then their episodes in one query.
 *
 * The late ones first, the oldest gap at the top; then the ones on the air, by
 * next broadcast; then the rest. The id closes the order, so a page read after
 * another never shows a show twice and another not at all.
 */
export async function listTracker({
  filter,
  terms = [],
  limit,
  offset,
}: {
  filter: TrackerFilter;
  terms?: string[];
  limit: number;
  offset: number;
}): Promise<TrackerShow[]> {
  const late = gaps();
  // Grouped once rather than looked up per show: the order needs it for all of
  // them before the page can be cut.
  const next = db()
    .select({
      seriesId: episodes.seriesId,
      airs: sql<string>`min(${episodes.airDate})`.as("airs"),
    })
    .from(episodes)
    .where(
      and(
        eq(episodes.status, "scheduled"),
        gte(episodes.airDate, sql`CURRENT_DATE`),
      ),
    )
    .groupBy(episodes.seriesId)
    .as("next");
  const shows = await db()
    .select({
      id: trackedSeries.id,
      title: media.title,
      providerId: media.providerId,
      posterPath: media.posterPath,
      enabled: trackedSeries.enabled,
      providerStatus: trackedSeries.providerStatus,
      lastSyncedAt: trackedSeries.lastSyncedAt,
      missing: sql<number>`coalesce(${late.missing}, 0)`,
      missingSince: late.since,
      /*
       * Whether a member asked for it. Read from the requests rather than
       * stored on the row: a series added by hand that someone later asks for
       * is from a request from then on, with nothing to keep in step.
       */
      fromRequest: sql<boolean>`EXISTS (
        SELECT 1 FROM media_request r WHERE r.media_id = ${trackedSeries.mediaId}
      )`,
    })
    .from(trackedSeries)
    .innerJoin(media, eq(media.id, trackedSeries.mediaId))
    .leftJoin(late, eq(late.seriesId, trackedSeries.id))
    .leftJoin(next, eq(next.seriesId, trackedSeries.id))
    .where(
      and(
        trackerSearch(terms),
        filter === "all"
          ? undefined
          : filter === "behind"
            ? isNotNull(late.seriesId)
            : sql`${trackerState} = ${filter}`,
      ),
    )
    .orderBy(
      sql`${late.seriesId} IS NULL`,
      sql`${late.since} NULLS LAST`,
      sql`${trackerState} <> 'airing'`,
      sql`CASE WHEN ${trackerState} = 'airing' THEN ${next.airs} END NULLS LAST`,
      asc(media.title),
      asc(trackedSeries.id),
    )
    .limit(limit)
    .offset(offset);
  if (shows.length === 0) return [];

  /*
   * Only the seasons the page can draw: from the last one that has aired
   * onwards, and the earlier ones that lack something. A show with a thousand
   * episodes costs a season of them.
   */
  const rows = await db()
    .select({
      seriesId: episodes.seriesId,
      season: episodes.seasonNumber,
      number: episodes.episodeNumber,
      title: episodes.title,
      airDate: episodes.airDate,
      status: episodes.status,
      taskId: episodeTasks.id,
      task: episodeTasks.status,
    })
    .from(episodes)
    .leftJoin(episodeTasks, eq(episodeTasks.episodeId, episodes.id))
    .where(
      and(
        inArray(
          episodes.seriesId,
          shows.map(({ id }) => id),
        ),
        or(
          sql`${episodes.seasonNumber} >= coalesce((
            SELECT max(a.season_number) FROM episode a
             WHERE a.series_id = ${episodes.seriesId}
               AND a.air_date <= CURRENT_DATE
          ), 0)`,
          sql`EXISTS (
            SELECT 1 FROM episode m
              JOIN episode_task k ON k.episode_id = m.id AND k.status = 'open'
             WHERE m.series_id = ${episodes.seriesId}
               AND m.season_number = ${episodes.seasonNumber}
          )`,
        ),
      ),
    );

  const day = dayKey();
  const held = new Map<string, TrackedEpisode[]>();
  for (const { seriesId, status, task, taskId, ...row } of rows) {
    const aired = row.airDate !== null && row.airDate < day;
    const mark = markOf(status, task, aired);
    const list = held.get(seriesId) ?? [];
    list.push({ ...row, mark, taskId: mark === "missing" ? taskId : null });
    held.set(seriesId, list);
  }
  return shows.map(({ posterPath, ...show }) => ({
    ...show,
    posterUrl: posterUrl(posterPath),
    seasons: seasonsOf(held.get(show.id) ?? []),
  }));
}

/** A season with episodes aired and missing, as one thing to go and fetch. */
export type OpenSeason = {
  providerId: string;
  title: string;
  posterUrl: string | null;
  seasonNumber: number;
  /** When the first of them aired. */
  airDate: string | null;
  /** In order, each with the task that stands for it. */
  episodes: { taskId: string; number: number }[];
};

/**
 * The open episode tasks, gathered by season.
 *
 * What is searched for is a season pack or one episode, never thirteen rows of
 * the same show, so the desk reads one line per season. Gathered in the query:
 * a tracker catching up raises hundreds of tasks and a handful of seasons.
 */
export async function listOpenSeasons(): Promise<OpenSeason[]> {
  const firstAired = sql<string | null>`min(${episodes.airDate})::text`;
  const rows = await db()
    .select({
      providerId: media.providerId,
      title: media.title,
      posterPath: media.posterPath,
      seasonNumber: episodes.seasonNumber,
      airDate: firstAired,
      episodes: sql<OpenSeason["episodes"]>`json_agg(
        json_build_object('taskId', ${episodeTasks.id}, 'number', ${episodes.episodeNumber})
        ORDER BY ${episodes.episodeNumber}
      )`,
    })
    .from(episodeTasks)
    .innerJoin(episodes, eq(episodes.id, episodeTasks.episodeId))
    .innerJoin(trackedSeries, eq(trackedSeries.id, episodes.seriesId))
    .innerJoin(media, eq(media.id, trackedSeries.mediaId))
    .where(eq(episodeTasks.status, "open"))
    .groupBy(media.id, episodes.seasonNumber)
    .orderBy(asc(firstAired), asc(media.title), asc(episodes.seasonNumber));

  return rows.map(({ posterPath, ...row }) => ({
    ...row,
    posterUrl: posterUrl(posterPath),
  }));
}

export async function closeEpisodeTask(
  taskId: string,
  status: "done" | "dismissed",
) {
  const [row] = await db()
    .update(episodeTasks)
    .set({ status, completedAt: new Date() })
    .where(eq(episodeTasks.id, taskId))
    .returning({ id: episodeTasks.id });
  if (!row) throw new NotFoundError("error.taskNotFound");
  return row;
}

/**
 * Links every tracked show to its server entry when one exists. Without that
 * key, episode reconciliation has nothing to compare against.
 */
export async function linkSeriesToLibrary(): Promise<number> {
  const result = await db().execute(sql`
    UPDATE tracked_series AS s
       SET plex_rating_key = l.rating_key
      FROM media AS m, library_item AS l
     WHERE s.media_id = m.id
       AND l.kind = 'show'
       AND l.tmdb_id = m.provider_id
       AND l.cut_provider_id IS NULL
       AND (s.plex_rating_key IS DISTINCT FROM l.rating_key)
  `);
  return result.count ?? 0;
}

/**
 * Shows due for a resync: active ones first, the one looked at longest ago
 * first.
 *
 * A show that is off is looked at too, once a week rather than twice a day.
 * Without that it could never come back: the provider is the only thing that
 * knows a finished series has been renewed, and a series nobody resyncs is
 * never asked about again.
 *
 * "Looked at" is the later of the last full sync and the last refused attempt.
 * Read on the sync alone, a series the provider keeps refusing would never
 * move and would stay first in line, so twenty of them would take every slot
 * on every cycle and no healthy series would be synced again.
 */
export async function seriesDueForSync(limit = 20) {
  const lookedAt = sql`GREATEST(${trackedSeries.lastSyncedAt}, ${trackedSeries.syncAttemptedAt})`;
  return db()
    .select({
      id: trackedSeries.id,
      providerId: media.providerId,
      title: media.title,
      lastSyncedAt: trackedSeries.lastSyncedAt,
    })
    .from(trackedSeries)
    .innerJoin(media, eq(media.id, trackedSeries.mediaId))
    .where(
      sql`(
        ${lookedAt} IS NULL
        OR ${lookedAt} < now() - CASE
             WHEN ${trackedSeries.enabled} THEN INTERVAL '12 hours'
             ELSE INTERVAL '7 days'
           END
      )`,
    )
    .orderBy(
      desc(trackedSeries.enabled),
      sql`${lookedAt} NULLS FIRST`,
      asc(trackedSeries.id),
    )
    .limit(limit);
}

/**
 * Records that the provider refused this series on this pass.
 *
 * Only for a refusal that belongs to the series: a gateway or a provider that
 * is down as a whole says nothing about it, and stamping it then would push a
 * healthy series half a day back for someone else's trouble.
 */
export async function markSeriesSyncAttempted(seriesId: string) {
  await db()
    .update(trackedSeries)
    .set({ syncAttemptedAt: new Date() })
    .where(eq(trackedSeries.id, seriesId));
}

/**
 * Series an accepted request should have put under watch, and did not.
 *
 * Accepting is what starts the tracker, and that call reaches the metadata
 * provider: when it does not answer, the decision still stands and the series
 * is left untracked. Rather than fail the decision, this picks up the leftovers
 * on the next cycle. Idempotent, since tracking a series that is already
 * tracked is an upsert. A series the administration took off the watch by
 * hand is not a leftover, and stays off.
 *
 * A request the provider keeps refusing is stamped and waits half a day, the
 * cadence of the series sync, so it cannot hold the ten places ahead of the
 * others. A failure of the whole service ends the pass instead: the step
 * fails and says so, and the next title would only have failed the same way.
 */
export async function trackAcceptedSeries(limit = 10): Promise<number> {
  const rows = await db()
    .select({ requestId: mediaRequests.id, providerId: media.providerId })
    .from(mediaRequests)
    .innerJoin(media, eq(media.id, mediaRequests.mediaId))
    .where(
      and(
        eq(media.mediaType, "tv"),
        eq(mediaRequests.status, "accepted"),
        isNull(mediaRequests.untrackedAt),
        sql`NOT EXISTS (
          SELECT 1 FROM tracked_series AS s WHERE s.media_id = ${media.id}
        )`,
        sql`(
          ${mediaRequests.trackAttemptedAt} IS NULL
          OR ${mediaRequests.trackAttemptedAt} < now() - INTERVAL '12 hours'
        )`,
      ),
    )
    .orderBy(
      sql`${mediaRequests.trackAttemptedAt} NULLS FIRST`,
      asc(mediaRequests.createdAt),
      asc(mediaRequests.id),
    )
    .limit(limit);

  let tracked = 0;
  for (const row of rows) {
    try {
      await trackSeries(row.providerId);
      tracked += 1;
    } catch (error) {
      if (isServiceWideFailure(error)) throw error;
      console.warn(
        `[series] deferred tracking failed providerId=${row.providerId}`,
        error,
      );
      await db()
        .update(mediaRequests)
        .set({ trackAttemptedAt: new Date() })
        .where(eq(mediaRequests.id, row.requestId));
    }
  }
  return tracked;
}
