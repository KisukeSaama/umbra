import "server-only";

import { foldSeasons } from "@/lib/desk";
import {
  adminCounts,
  lastSyncAt,
  seasonLengths,
  typicalWeights,
} from "@/lib/domain/admin";
import { titleDetail, titleScore } from "@/lib/domain/catalog";
import { activePoll } from "@/lib/domain/polls";
import {
  lastReportAt,
  listReports,
  waitingOnReports,
  type ReportRow,
} from "@/lib/domain/reports";
import {
  countRequests,
  lastRequestAt,
  listRequests,
  waitingOnRequests,
  type RequestRow,
} from "@/lib/domain/requests";
import { listEnabledSearchSites } from "@/lib/domain/search-sites";
import { seasonGaps } from "@/lib/domain/season-gap";
import { listOpenSeasons, upcomingEpisodes } from "@/lib/domain/series";
import { storageOutlook } from "@/lib/domain/storage";
import { dayKey } from "@/lib/format";
import {
  REPORT_STAGE_STATUSES,
  REQUEST_STAGE_STATUSES,
  compareQueueRows,
} from "@/lib/queue";
import { isAsk } from "@/lib/reports/reasons";
import { forStaff } from "@/server/pages/read";
import { subject } from "@/server/pages/site";

/** The counts beside the sections, for the frame of the workspace. */
export const adminShell = forStaff(() => adminCounts());

/** What waits in line under the one in hand, before the queue takes over. */
const IN_LINE = 12;
/** Rows an errand list shows before sending the reader to its queue. */
const SHOWN = 6;

export type DeskRow =
  { kind: "request"; row: RequestRow } | { kind: "report"; row: ReportRow };

const oldestFirst = compareQueueRows("oldest");
const byAge = (left: DeskRow, right: DeskRow) =>
  oldestFirst(left.row, right.row);

/** What a list is not showing, told apart by the queue it is found in. */
export type Overflow = { requests: number; reports: number };

export const desk = forStaff(async () => {
  const [requested, open, accepted, takenUp, seasons, sites, storage] =
    await Promise.all([
      listRequests(REQUEST_STAGE_STATUSES.todo),
      listReports(REPORT_STAGE_STATUSES.todo),
      listRequests(REQUEST_STAGE_STATUSES.doing),
      listReports(REPORT_STAGE_STATUSES.doing),
      listOpenSeasons(),
      listEnabledSearchSites(),
      storageOutlook(),
    ]);

  const asks = takenUp.filter(({ reason }) => isAsk(reason));
  const faults = takenUp.filter(({ reason }) => !isAsk(reason));
  // An accepted series and the episodes it lacks are one errand, not two.
  const { byRequest, rest } = foldSeasons(
    seasons,
    new Set(
      accepted.flatMap(({ media }) =>
        media.kind === "tv" ? [media.providerId] : [],
      ),
    ),
    asks.map(({ media, seasonNumber }) => ({
      providerId: media.providerId,
      seasonNumber,
    })),
  );

  const decide = rowsOf(requested, open);
  const add = rowsOf(accepted, asks);
  const inLine = decide.slice(0, IN_LINE);
  // People first: whatever the tracker raised by itself has nobody waiting.
  const addShown = add.slice(0, SHOWN);
  const seasonsShown = rest.slice(0, SHOWN - addShown.length);
  const fixShown = faults.slice(0, SHOWN);

  const shownReports = [
    ...[...inLine, ...addShown].flatMap((one) =>
      one.kind === "report" ? [one.row] : [],
    ),
    ...fixShown,
  ];
  const [
    waitingRequests,
    waitingReports,
    gaps,
    units,
    lengths,
    lastRequest,
    lastReport,
  ] = await Promise.all([
    waitingOnRequests(
      inLine.flatMap((one) => (one.kind === "request" ? [one.row.id] : [])),
    ),
    waitingOnReports(shownReports.map(({ id }) => id)),
    seasonGaps(shownReports),
    typicalWeights(),
    seasonLengths(
      inLine.flatMap(({ row: { media } }) =>
        media.kind === "tv" ? [media.providerId] : [],
      ),
    ),
    lastRequestAt(),
    lastReportAt(),
  ]);
  const last =
    [lastRequest, lastReport]
      .filter((date): date is Date => date !== null)
      .sort((left, right) => right.getTime() - left.getTime())[0] ?? null;

  return {
    sites,
    storage,
    decide: {
      total: decide.length,
      inLine,
      hidden: overflow(decide.slice(IN_LINE)),
    },
    add: {
      total: add.length + rest.length,
      shown: addShown,
      seasons: seasonsShown,
      hidden: overflow(add.slice(SHOWN)),
      hiddenSeasons: rest.length - seasonsShown.length,
      byRequest,
    },
    fix: {
      total: faults.length,
      shown: fixShown,
      hidden: overflow(rowsOf([], faults.slice(SHOWN))),
    },
    waitingRequests,
    waitingReports,
    gaps,
    units,
    lengths,
    last,
  };
});

/** What the metadata provider knows of the title of an ask. */
export const deskDetail = forStaff(async ({ search, locale }) => {
  const { kind, id } = subject(search);
  try {
    const [detail, score] = await Promise.all([
      titleDetail(kind, id, locale),
      titleScore(kind, id, locale),
    ]);
    return {
      genres: detail.genres,
      runtime: detail.runtime,
      seasons: detail.seasons.map(
        ({ seasonNumber, episodeCount, onServer }) => ({
          seasonNumber,
          episodeCount,
          onServer,
        }),
      ),
      backdropUrl: detail.backdropUrl,
      score,
    };
  } catch (error) {
    // A provider that is down takes a few figures away, never the buttons.
    console.warn(`[desk] no detail providerId=${id}`, error);
    return null;
  }
});

/** Read far enough for the week to be whole; the rail shows a few. */
const UPCOMING_READ = 60;

export const deskRail = forStaff(async () => {
  const [storage, counts, postponed, upcoming, poll, synced] =
    await Promise.all([
      storageOutlook(),
      adminCounts(),
      countRequests(REQUEST_STAGE_STATUSES.later),
      upcomingEpisodes(UPCOMING_READ),
      activePoll(),
      lastSyncAt(),
    ]);
  return {
    storage,
    drafts: counts.drafts,
    failing: counts.failingJobs,
    postponed,
    upcoming,
    poll,
    synced,
    today: dayKey(),
  };
});

function rowsOf(requests: RequestRow[], reports: ReportRow[]): DeskRow[] {
  return [
    ...requests.map((row) => ({ kind: "request" as const, row })),
    ...reports.map((row) => ({ kind: "report" as const, row })),
  ].sort(byAge);
}

function overflow(hidden: DeskRow[]): Overflow {
  const reports = hidden.filter(
    (one) => one.kind === "report" && !isAsk(one.row.reason),
  ).length;
  return { requests: hidden.length - reports, reports };
}
