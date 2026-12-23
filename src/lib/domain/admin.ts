import "server-only";

import { and, desc, eq, gt, inArray, isNotNull, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  announcements,
  episodes,
  episodeTasks,
  jobRuns,
  jobState,
  media,
  storageTreeSnapshots,
  trackedSeries,
} from "@/lib/db/schema";
import type { SeasonLength } from "@/lib/desk";
import { countReports } from "@/lib/domain/reports";
import { countRequests } from "@/lib/domain/requests";
import { REPORT_STAGE_STATUSES, REQUEST_STAGE_STATUSES } from "@/lib/queue";
import { cache } from "@/lib/request-context";

/**
 * What the workspace shows on its own navigation.
 *
 * A count next to a section is the difference between a menu and a desk: it is
 * what tells the administrator where the work is before they open anything. So
 * it counts what needs them now: a request already accepted is waiting on a
 * file and leaves by itself, and a badge that never goes out is not read.
 * Every figure here is a count, never a page of rows, so carrying it on every
 * screen costs one cheap query each.
 */

export type AdminCounts = {
  /** Requests nobody has answered yet. */
  requests: number;
  /** Faults nobody has taken up yet. */
  reports: number;
  /** Episodes aired and not on the server. */
  episodes: number;
  drafts: number;
  /** Steps whose most recent run failed. Zero is the ordinary state. */
  failingJobs: number;
};

/** Read once per render, for the sidebar and the desk alike. */
export const adminCounts = cache(async (): Promise<AdminCounts> => {
  // A season asked for is filed as a report but listed with the requests, so it
  // is counted where it is listed.
  const [requests, asks, reports, episodes, drafts, failingJobs] =
    await Promise.all([
      countRequests(REQUEST_STAGE_STATUSES.todo),
      countReports(REPORT_STAGE_STATUSES.todo, "ask"),
      countReports(REPORT_STAGE_STATUSES.todo, "fault"),
      openEpisodeTaskCount(),
      draftAnnouncementCount(),
      failingJobCount(),
    ]);

  return { requests: requests + asks, reports, episodes, drafts, failingJobs };
});

export async function openEpisodeTaskCount(): Promise<number> {
  const [row] = await db()
    .select({ count: sql<number>`count(*)::int` })
    .from(episodeTasks)
    .where(eq(episodeTasks.status, "open"));
  return row?.count ?? 0;
}

export async function draftAnnouncementCount(): Promise<number> {
  const [row] = await db()
    .select({ count: sql<number>`count(*)::int` })
    .from(announcements)
    .where(eq(announcements.published, false));
  return row?.count ?? 0;
}

/**
 * Steps whose last attempt failed.
 *
 * Only the most recent run of each step counts: a failure three days ago that
 * has been succeeding since is history, not a thing to badge.
 */
async function failingJobCount(): Promise<number> {
  const latest = db()
    .select({
      jobName: jobRuns.jobName,
      status: jobRuns.status,
      rank: sql<number>`row_number() OVER (PARTITION BY ${jobRuns.jobName} ORDER BY ${jobRuns.startedAt} DESC)`.as(
        "rank",
      ),
    })
    .from(jobRuns)
    .as("latest");

  const [row] = await db()
    .select({ count: sql<number>`count(*)::int` })
    .from(latest)
    .where(and(eq(latest.rank, 1), eq(latest.status, "failure")));
  return row?.count ?? 0;
}

/** When a step of the synchronisation last went through, whichever it was. */
export async function lastSyncAt(): Promise<Date | null> {
  const [row] = await db()
    .select({ at: jobState.lastSuccessAt })
    .from(jobState)
    .where(isNotNull(jobState.lastSuccessAt))
    .orderBy(desc(jobState.lastSuccessAt))
    .limit(1);
  return row?.at ?? null;
}

/**
 * What a film and an episode usually weigh here, as the last walk of the disks
 * measured them. Null for a kind the server holds none of yet.
 */
export async function typicalWeights(): Promise<{
  movieBytes: number | null;
  episodeBytes: number | null;
}> {
  const [row] = await db()
    .select({
      movieBytes: storageTreeSnapshots.movieBytes,
      episodeBytes: storageTreeSnapshots.episodeBytes,
    })
    .from(storageTreeSnapshots)
    .orderBy(desc(storageTreeSnapshots.scannedAt))
    .limit(1);
  return row ?? { movieBytes: null, episodeBytes: null };
}

/**
 * How long the seasons of these series are, by provider id, for those the
 * tracker has a calendar of.
 *
 * One query for a page of rows: a series nobody watches over has no entry, and
 * the queue leaves its size blank rather than ask the provider row by row.
 */
export async function seasonLengths(
  providerIds: string[],
): Promise<Map<string, SeasonLength[]>> {
  const lengths = new Map<string, SeasonLength[]>();
  if (providerIds.length === 0) return lengths;

  const rows = await db()
    .select({
      providerId: media.providerId,
      seasonNumber: episodes.seasonNumber,
      listed: sql<number>`count(*)::int`,
      missing: sql<number>`count(*) FILTER (WHERE NOT ${episodes.plexAvailable})::int`,
    })
    .from(episodes)
    .innerJoin(trackedSeries, eq(trackedSeries.id, episodes.seriesId))
    .innerJoin(media, eq(media.id, trackedSeries.mediaId))
    .where(
      and(
        eq(media.mediaType, "tv"),
        inArray(media.providerId, [...new Set(providerIds)]),
        // Specials are numbered zero and nobody asks for them.
        gt(episodes.seasonNumber, 0),
      ),
    )
    .groupBy(media.providerId, episodes.seasonNumber);

  for (const { providerId, ...season } of rows)
    lengths.set(providerId, [...(lengths.get(providerId) ?? []), season]);
  return lengths;
}
