import "server-only";

import { z } from "zod";

import { parseDirectorySort } from "@/lib/directory-sort";
import {
  countAccounts,
  countDirectory,
  listAccounts,
  requestsInFlight,
} from "@/lib/domain/accounts";
import { seasonLengths, typicalWeights } from "@/lib/domain/admin";
import {
  announcementToEdit,
  countPublishedAnnouncements,
  draftAnnouncements,
  featuredAnnouncement,
  publishedHistory,
} from "@/lib/domain/announcements";
import { serverMemberCount } from "@/lib/domain/membership";
import { activePoll } from "@/lib/domain/polls";
import { reactionRoster } from "@/lib/domain/reactions";
import {
  countReports,
  listReports,
  waitingOnReports,
  type ReportRow,
} from "@/lib/domain/reports";
import {
  countRequests,
  listRequests,
  waitingOnRequests,
  type RequestRow,
} from "@/lib/domain/requests";
import {
  listEnabledSearchSites,
  listSearchSites,
} from "@/lib/domain/search-sites";
import { seasonGaps } from "@/lib/domain/season-gap";
import { countTracker, listTracker } from "@/lib/domain/series";
import { storageDetail, storageTree, storageTrend } from "@/lib/domain/storage";
import { storageTitles } from "@/lib/domain/storage-reclaim";
import { dayKey } from "@/lib/format";
import { runningJob, syncStatus } from "@/lib/jobs";
import {
  mergePageBy,
  mergeWindow,
  paginate,
  parsePage,
} from "@/lib/pagination";
import {
  QUEUE_STAGES,
  REPORT_QUEUE_STAGES,
  REPORT_STAGE_STATUSES,
  REQUEST_STAGE_STATUSES,
  compareQueueRows,
  countByStage,
  holdsReports,
  parseQueueKind,
  parseQueueOrder,
  parseQueueSearch,
  parseQueueStage,
  queueSearchTerms,
} from "@/lib/queue";
import { SEARCH_SAMPLES } from "@/lib/search-sites";
import { parseTrackerFilter } from "@/lib/tracker";
import { forStaff } from "@/server/pages/read";

/** Members per page. One line each, so the page holds more than a queue does. */
const ACCOUNTS_PER_PAGE = 40;

export const accounts = forStaff(async ({ viewer, search: params }) => {
  const search = parseQueueSearch(params.get("q"));
  const sort = parseDirectorySort(params.get("sort"));
  // How many people have the server, against how many of them ever opened
  // Umbra. Counted by the membership sweep, so this page waits on no gateway.
  const [total, onServer, found] = await Promise.all([
    countAccounts(),
    serverMemberCount(),
    countDirectory("members", search),
  ]);
  const page = paginate(
    found,
    parsePage(params.get("page")),
    ACCOUNTS_PER_PAGE,
  );
  const [team, members] = await Promise.all([
    page.page === 1 ? listAccounts("team", search, undefined, sort) : [],
    listAccounts(
      "members",
      search,
      { limit: page.perPage, offset: page.offset },
      sort,
    ),
  ]);
  const inFlight = await requestsInFlight(
    [...team, ...members].map(({ id }) => id),
  );
  return {
    isAdmin: viewer.role === "admin",
    search,
    sort,
    total,
    onServer,
    found,
    page,
    team,
    members,
    inFlight,
    now: new Date(),
  };
});

/** Notes per page of the history, a few months of a talkative server. */
const NOTES_PER_PAGE = 12;

export const announcements = forStaff(async ({ search: params }) => {
  const wanted = z.uuid().safeParse(params.get("edit"));
  const total = await countPublishedAnnouncements();
  const page = paginate(total, parsePage(params.get("page")), NOTES_PER_PAGE);

  const [edited, featured, poll, drafts, sent, members] = await Promise.all([
    wanted.success ? announcementToEdit(wanted.data) : null,
    featuredAnnouncement(),
    activePoll(),
    draftAnnouncements(),
    publishedHistory({ limit: page.perPage, offset: page.offset }),
    countAccounts(),
  ]);
  // Members only ever see the counts; the staff also see who liked, never who
  // disliked.
  const likers = await reactionRoster(sent.map(({ id }) => id));
  return { total, page, edited, featured, poll, drafts, sent, members, likers };
});

/**
 * Rows per page of a queue.
 *
 * Longer than a feed on the member side: this is work somebody goes through
 * rather than a page somebody browses. The count and the slice are two queries
 * rather than one list cut down afterwards: the point is that the rows of a year
 * of history never come back at all.
 */
const QUEUE_PER_PAGE = 20;

export const reports = forStaff(async ({ search: params }) => {
  const stage = parseQueueStage(params.get("stage"), REPORT_QUEUE_STAGES);
  const order = parseQueueOrder(params.get("order"), stage);
  const search = parseQueueSearch(params.get("q"));

  const counts = await countByStage(REPORT_QUEUE_STAGES, (one) =>
    countReports(REPORT_STAGE_STATUSES[one], "fault", search),
  );
  const page = paginate(
    counts[stage],
    parsePage(params.get("page")),
    QUEUE_PER_PAGE,
  );
  const rows = await listReports(
    REPORT_STAGE_STATUSES[stage],
    { limit: page.perPage, offset: page.offset },
    "fault",
    order,
    search,
  );
  const [waiting, searchSites] = await Promise.all([
    waitingOnReports(rows.map(({ id }) => id)),
    listEnabledSearchSites(),
  ]);
  return {
    stage,
    order,
    search,
    counts,
    page,
    reports: rows,
    waiting,
    searchSites,
  };
});

/** One row of the queue, whichever table it came out of. */
export type QueueEntry =
  { kind: "request"; request: RequestRow } | { kind: "ask"; ask: ReportRow };

const rowOf = (entry: QueueEntry): RequestRow | ReportRow =>
  entry.kind === "request" ? entry.request : entry.ask;

export const requests = forStaff(async ({ search: params }) => {
  const stage = parseQueueStage(params.get("stage"));
  const order = parseQueueOrder(params.get("order"), stage);
  const search = parseQueueSearch(params.get("q"));
  const kind = parseQueueKind(params.get("kind"));
  const only = kind === "all" ? undefined : kind;

  // A season asked for is never put off, so the stage of what waits for room
  // holds requests alone.
  const counts = await countByStage(QUEUE_STAGES, async (one) => {
    const [requests, asks] = await Promise.all([
      countRequests(REQUEST_STAGE_STATUSES[one], search, only),
      holdsReports(one)
        ? countReports(REPORT_STAGE_STATUSES[one], "ask", search, only)
        : 0,
    ]);
    return requests + asks;
  });
  const page = paginate(
    counts[stage],
    parsePage(params.get("page")),
    QUEUE_PER_PAGE,
  );
  const window = mergeWindow(page);
  const [requestRows, askRows] = await Promise.all([
    listRequests(REQUEST_STAGE_STATUSES[stage], window, order, search, only),
    holdsReports(stage)
      ? listReports(
          REPORT_STAGE_STATUSES[stage],
          window,
          "ask",
          order,
          search,
          only,
        )
      : [],
  ]);
  const compare = compareQueueRows(order);
  const entries = mergePageBy<QueueEntry>(
    page,
    [
      requestRows.map((request) => ({ kind: "request" as const, request })),
      askRows.map((ask) => ({ kind: "ask" as const, ask })),
    ],
    (left, right) => compare(rowOf(left), rowOf(right)),
  );
  const shown = entries.flatMap((entry) =>
    entry.kind === "request" ? [entry.request] : [],
  );
  const asks = entries.flatMap((entry) =>
    entry.kind === "ask" ? [entry.ask] : [],
  );
  // The room it takes is what decides, and nothing once it is decided.
  const weighed = stage === "todo" || stage === "later";
  const [waiting, waitingOnAsks, searchSites, gaps, units, lengths] =
    await Promise.all([
      waitingOnRequests(shown.map(({ id }) => id)),
      waitingOnReports(asks.map(({ id }) => id)),
      listEnabledSearchSites(),
      seasonGaps(asks),
      typicalWeights(),
      seasonLengths(
        weighed
          ? [...shown, ...asks].flatMap(({ media }) =>
              media.kind === "tv" ? [media.providerId] : [],
            )
          : [],
      ),
    ]);
  return {
    stage,
    order,
    search,
    kind,
    counts,
    page,
    entries,
    weighed,
    waiting,
    waitingOnAsks,
    searchSites,
    gaps,
    units,
    lengths,
  };
});

export const searchSites = forStaff(async () => {
  const [sites, [wanted]] = await Promise.all([
    listSearchSites(),
    listRequests(REQUEST_STAGE_STATUSES.doing, { limit: 1, offset: 0 }),
  ]);
  const example = wanted
    ? {
        kind: wanted.media.kind,
        title: wanted.media.title,
        year: wanted.media.year,
      }
    : SEARCH_SAMPLES[0];
  return { sites, example };
});

const SHOWS_PER_PAGE = 30;

export const series = forStaff(async ({ search: params }) => {
  const filter = parseTrackerFilter(params.get("show"));
  const name = parseQueueSearch(params.get("q"));
  const terms = queueSearchTerms(name);

  const counts = await countTracker(terms);
  const page = paginate(
    counts[filter],
    parsePage(params.get("page")),
    SHOWS_PER_PAGE,
  );
  const [shows, sites] = await Promise.all([
    listTracker({ filter, terms, limit: page.perPage, offset: page.offset }),
    listEnabledSearchSites(),
  ]);
  return {
    filter,
    name,
    counts,
    page,
    shows,
    sites,
    // The desk's own day, the one the calendar is compared with.
    day: dayKey(),
  };
});

export const storage = forStaff(async ({ viewer }) => {
  const [detail, trend, tree, running, searchSites] = await Promise.all([
    storageDetail(),
    storageTrend(),
    storageTree(),
    runningJob("storage-scan"),
    listEnabledSearchSites(),
  ]);
  return {
    detail,
    trend,
    tree,
    titles:
      detail && tree
        ? await storageTitles(
            { order: "heaviest", kind: "all", limit: 12 },
            tree,
          )
        : null,
    // The walk outlives the page that started it, so its state comes from the
    // run rather than from whoever pressed the button.
    scan: {
      running: running !== null,
      startedAt: running?.startedAt.toISOString() ?? null,
      progress: running?.progress ?? null,
    },
    searchSites,
    canDelete: viewer.role === "admin",
  };
});

export const sync = forStaff(async () => {
  const now = new Date();
  return { now, status: await syncStatus(now) };
});
