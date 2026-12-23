import "server-only";

import { titlePlexLinks } from "@/lib/domain/catalog";
import { askedAt, type FollowUpEntry } from "@/lib/domain/follow-up";
import {
  countReportsFollowedBy,
  listReportsFollowedBy,
} from "@/lib/domain/reports";
import {
  countRequestsBy,
  type FollowUpStage,
  listRequestsBy,
  recentArrivalsFor,
} from "@/lib/domain/requests";
import { mergePage, mergeWindow, paginate, parsePage } from "@/lib/pagination";
import { ASK_STEPS, REQUEST_STEPS } from "@/lib/requests";
import { forMembers } from "@/server/pages/read";

/**
 * Entries per section. The lists page on their own parameter, so stepping back
 * through old requests does not scroll the reports away underneath.
 */
const PER_PAGE = 10;

/** Finished ones are read far less often, and stand in the narrow column. */
const PER_SETTLED_PAGE = 5;

/** What landed this week, before what is still on its way. */
const MAX_ARRIVALS = 6;

/** How long a season that came in is still news, as a title is. */
const ARRIVED_MS = 7 * 24 * 60 * 60 * 1000;

export const activity = forMembers(async ({ viewer, search }) => {
  const [arrivals, live, settled, reportCount] = await Promise.all([
    readArrivals(viewer.id),
    readEntries(viewer.id, "live", search.get("requests"), PER_PAGE),
    readEntries(viewer.id, "settled", search.get("done"), PER_SETTLED_PAGE),
    countReportsFollowedBy(viewer.id, "fault"),
  ]);
  const reportPage = paginate(
    reportCount,
    parsePage(search.get("reports")),
    PER_PAGE,
  );
  const reports = await listReportsFollowedBy(viewer.id, {
    limit: reportPage.perPage,
    offset: reportPage.offset,
    nature: "fault",
  });

  // Where to watch what has landed, by the id of its line.
  const landed = [...arrivals, ...live.entries].flatMap((entry) => {
    const row = entry.kind === "request" ? entry.request : entry.ask;
    const steps: readonly string[] =
      entry.kind === "request" ? REQUEST_STEPS : ASK_STEPS;
    return row.status === steps.at(-1) ? [row] : [];
  });
  const plex = new Map(
    await Promise.all(
      landed.map(
        async ({ id, media }) =>
          [id, await titlePlexLinks(media.kind, media.providerId)] as const,
      ),
    ),
  );

  return { arrivals, live, settled, reportCount, reportPage, reports, plex };
});

/**
 * What this member asked for that landed this week, titles and seasons alike,
 * newest first.
 */
async function readArrivals(accountId: string): Promise<FollowUpEntry[]> {
  const [requests, asks] = await Promise.all([
    recentArrivalsFor(accountId, MAX_ARRIVALS),
    listReportsFollowedBy(accountId, {
      limit: 20,
      offset: 0,
      nature: "ask",
      stage: "settled",
    }),
  ]);
  const since = Date.now() - ARRIVED_MS;
  const seasons = asks.filter(
    (ask) =>
      ask.status === "resolved" && (ask.closedAt?.getTime() ?? 0) > since,
  );
  return [
    ...requests.map((request) => ({
      at: request.updatedAt,
      entry: { kind: "request" as const, request },
    })),
    ...seasons.map((ask) => ({
      at: ask.closedAt ?? ask.createdAt,
      entry: { kind: "ask" as const, ask },
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, MAX_ARRIVALS)
    .map(({ entry }) => entry);
}

/**
 * One page of one half of what this member asked for: the requests and the asks
 * read separately, each far enough to cut the page out of the two.
 */
async function readEntries(
  accountId: string,
  stage: FollowUpStage,
  asked: string | null,
  perPage: number,
) {
  const [requestCount, askCount] = await Promise.all([
    countRequestsBy(accountId, stage),
    countReportsFollowedBy(accountId, "ask", stage),
  ]);
  const page = paginate(requestCount + askCount, parsePage(asked), perPage);
  const window = { ...mergeWindow(page), stage };
  const [requests, asks] = await Promise.all([
    listRequestsBy(accountId, window),
    listReportsFollowedBy(accountId, { ...window, nature: "ask" }),
  ]);
  return {
    page,
    entries: mergePage<FollowUpEntry>(
      page,
      [
        requests.map((request) => ({ kind: "request" as const, request })),
        asks.map((ask) => ({ kind: "ask" as const, ask })),
      ],
      askedAt,
    ),
  };
}
