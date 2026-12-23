import "server-only";

import { cache } from "react";

import { and, eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { announcements, episodeTasks, jobRuns } from "@/lib/db/schema";
import { countReports } from "@/lib/domain/reports";
import { countRequests } from "@/lib/domain/requests";
import { REPORT_STAGE_STATUSES, REQUEST_STAGE_STATUSES } from "@/lib/queue";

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
