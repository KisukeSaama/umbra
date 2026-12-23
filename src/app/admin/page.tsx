import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { QueueList } from "@/components/admin/queue-row";
import { ReportItem } from "@/components/admin/report-item";
import { RequestItem } from "@/components/admin/request-item";
import { codes, SeasonItem } from "@/components/admin/season-item";
import { since } from "@/components/admin/since";
import { UmbraFigure } from "@/components/brand";
import { ChevronRightIcon } from "@/components/icons";
import { requireStaffPage } from "@/lib/auth/session";
import { foldSeasons } from "@/lib/desk";
import { adminCounts } from "@/lib/domain/admin";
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
import { listOpenSeasons } from "@/lib/domain/series";
import { storageOutlook } from "@/lib/domain/storage";
import { roughly } from "@/lib/domain/storage-room";
import { formatBytes } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";
import { getI18n, getTranslator } from "@/lib/i18n/server";
import {
  REPORT_STAGE_STATUSES,
  REQUEST_STAGE_STATUSES,
  compareQueueRows,
} from "@/lib/queue";
import { isAsk } from "@/lib/reports/reasons";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("meta.admin", { section: t("admin.nav.dashboard") }) };
}

/** Rows each list shows before sending the reader to the queue. */
const SHOWN = 12;

type Row =
  { kind: "request"; row: RequestRow } | { kind: "report"; row: ReportRow };

const oldestFirst = compareQueueRows("oldest");
const byAge = (left: Row, right: Row) => oldestFirst(left.row, right.row);

/**
 * The desk.
 *
 * Opened for two minutes to clear what waits, so the whole of the common work
 * is done here, in the order it is done: answer what is new, go and find what
 * was accepted, put right what was reported. A row that needs an answer and a
 * row that needs an errand never share a list, since they are not the same
 * gesture. The rows are the ones the queues draw, buttons included.
 *
 * What is to decide reads oldest first, as the queues do: whoever has waited
 * longest is answered first, and the rest of the list is found in the same
 * order one page away. How many are waiting is on the row for whoever wants to
 * weigh it.
 *
 * Above them, only what bears on the answer: the room left on the disks, and
 * what is stuck elsewhere when something is. Nothing about whether the server
 * is up: if Umbra answered, it is.
 */
export default async function AdminDashboardPage() {
  await requireStaffPage();
  const { t, locale } = await getI18n();

  const [requested, open, accepted, takenUp, seasons, sites] =
    await Promise.all([
      listRequests(REQUEST_STAGE_STATUSES.todo),
      listReports(REPORT_STAGE_STATUSES.todo),
      listRequests(REQUEST_STAGE_STATUSES.doing),
      listReports(REPORT_STAGE_STATUSES.doing),
      listOpenSeasons(),
      listEnabledSearchSites(),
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
  const fix = rowsOf([], faults);
  // People first: whatever the tracker raised by itself has nobody waiting.
  const addShown = add.slice(0, SHOWN);
  const seasonsShown = rest.slice(0, SHOWN - addShown.length);

  const shown = [
    ...decide.slice(0, SHOWN),
    ...addShown,
    ...fix.slice(0, SHOWN),
  ];
  const shownReports = shown.flatMap((one) =>
    one.kind === "report" ? [one.row] : [],
  );
  const [waitingRequests, waitingReports, gaps] = await Promise.all([
    waitingOnRequests(
      shown.flatMap((one) => (one.kind === "request" ? [one.row.id] : [])),
    ),
    waitingOnReports(shownReports.map(({ id }) => id)),
    seasonGaps(shownReports),
  ]);

  const draw = (one: Row) =>
    one.kind === "request" ? (
      <RequestItem
        key={one.row.id}
        request={one.row}
        waiting={waitingRequests.get(one.row.id) ?? []}
        detail={
          one.row.media.kind === "tv" && one.row.status === "accepted"
            ? byRequest.get(one.row.media.providerId)?.map(codes).join(", ")
            : undefined
        }
        showStatus={false}
        searchSites={sites}
      />
    ) : (
      <ReportItem
        key={one.row.id}
        report={one.row}
        gap={gaps.get(one.row.id)}
        waiting={waitingReports.get(one.row.id) ?? []}
        showStatus={false}
        searchSites={sites}
      />
    );

  const errands = add.length + rest.length;
  const quiet = decide.length + errands + fix.length === 0;

  return (
    <>
      <Glance t={t} locale={locale} />

      {quiet ? (
        <Clear t={t} locale={locale} />
      ) : (
        <div className="mt-10 space-y-12 sm:space-y-14">
          {decide.length > 0 ? (
            <Desk
              id="decide"
              title={t("admin.desk.decide")}
              count={decide.length}
              more={overflow(decide, t)}
            >
              <QueueList>{decide.slice(0, SHOWN).map(draw)}</QueueList>
            </Desk>
          ) : (
            <p className="text-muted-foreground text-base">
              {t("admin.desk.decideNone")}
            </p>
          )}

          {errands > 0 ? (
            <Desk
              id="add"
              title={t("admin.desk.add")}
              count={errands}
              aside={
                sites.length > 0 ? (
                  t("admin.desk.addNote")
                ) : (
                  <Link href="/admin/search-sites" className={LINK}>
                    {t("admin.desk.addSite")}
                  </Link>
                )
              }
              more={[
                {
                  href: "/admin/requests?stage=doing",
                  count: add.length - addShown.length,
                  key: "admin.desk.more.requests" as const,
                },
                {
                  href: "/admin/series",
                  count: rest.length - seasonsShown.length,
                  key: "admin.desk.more.seasons" as const,
                },
              ].flatMap(({ href, count, key }) =>
                count > 0 ? [{ href, label: t(key, { count }) }] : [],
              )}
            >
              <QueueList plain>
                {addShown.map(draw)}
                {seasonsShown.map((season) => (
                  <SeasonItem
                    key={`${season.providerId}:${season.seasonNumber}`}
                    season={season}
                    searchSites={sites}
                  />
                ))}
              </QueueList>
            </Desk>
          ) : null}

          {fix.length > 0 ? (
            <Desk
              id="fix"
              title={t("admin.desk.fix")}
              count={fix.length}
              more={overflow(fix, t, "?stage=doing")}
            >
              <QueueList plain>{fix.slice(0, SHOWN).map(draw)}</QueueList>
            </Desk>
          ) : null}
        </div>
      )}
    </>
  );
}

function rowsOf(requests: RequestRow[], reports: ReportRow[]): Row[] {
  return [
    ...requests.map((row) => ({ kind: "request" as const, row })),
    ...reports.map((row) => ({ kind: "report" as const, row })),
  ].sort(byAge);
}

/** What a list is not showing, told apart by the queue it is found in. */
function overflow(rows: Row[], t: Translator, query = "") {
  const hidden = rows.slice(SHOWN);
  const faults = hidden.filter(
    (one) => one.kind === "report" && !isAsk(one.row.reason),
  ).length;
  const asked = hidden.length - faults;
  return [
    ...(asked > 0
      ? [
          {
            href: `/admin/requests${query}`,
            label: t("admin.desk.more.requests", { count: asked }),
          },
        ]
      : []),
    ...(faults > 0
      ? [
          {
            href: `/admin/reports${query}`,
            label: t("admin.desk.more.reports", { count: faults }),
          },
        ]
      : []),
  ];
}

const LINK =
  "focus-visible:ring-ring/50 inline-flex items-center gap-1 rounded-md font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 pointer-coarse:min-h-11";

/** One of the three lists, under its name and what it holds. */
function Desk({
  id,
  title,
  count,
  aside,
  more,
  children,
}: {
  id: string;
  title: string;
  count: number;
  aside?: ReactNode;
  more: { href: string; label: string }[];
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id={id} className="text-xl font-semibold tracking-tight">
          {title}
          <span className="text-muted-foreground ml-2.5 font-normal tabular-nums">
            {count}
          </span>
        </h2>
        {aside ? (
          <p className="text-muted-foreground text-sm">{aside}</p>
        ) : null}
      </div>
      {children}
      {more.length > 0 ? (
        <p className="mt-3 flex flex-wrap gap-x-6 text-sm">
          {more.map(({ href, label }) => (
            <Link key={href} href={href} className={LINK}>
              {label}
              <ChevronRightIcon className="size-3" />
            </Link>
          ))}
        </p>
      ) : null}
    </section>
  );
}

/**
 * What bears on an answer before any row is read: how much room is left, in
 * titles as well as in bytes, what is already waiting for some, and what is
 * stuck elsewhere. Each leads to where it is dealt with, and one with nothing
 * to say is not drawn.
 */
async function Glance({ t, locale }: { t: Translator; locale: Locale }) {
  const [storage, postponed, counts] = await Promise.all([
    storageOutlook(),
    countRequests(REQUEST_STAGE_STATUSES.later),
    adminCounts(),
  ]);
  const movies = storage?.room.movies ?? null;

  const links = [
    {
      href: "/admin/requests?stage=later",
      key: "admin.desk.postponed" as const,
      count: postponed,
    },
    {
      href: "/admin/announcements",
      key: "admin.desk.drafts" as const,
      count: counts.drafts,
    },
    {
      href: "/admin/sync",
      key: "admin.desk.failing" as const,
      count: counts.failingJobs,
      alarming: true,
    },
  ].filter(({ count }) => count > 0);
  if (!storage && links.length === 0) return null;

  return (
    <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
      {storage ? (
        <Link
          href="/admin/storage"
          className="focus-visible:ring-ring/50 group inline-flex flex-wrap items-baseline gap-x-2.5 rounded-md outline-none focus-visible:ring-3"
        >
          <span
            className={cn(
              "umbra-figure text-4xl",
              storage.state === "full" && "text-destructive",
            )}
          >
            {formatBytes(storage.availableBytes, locale)}
          </span>
          <span className="text-muted-foreground group-hover:text-foreground text-sm transition-colors">
            {t("storage.freeOf", {
              total: formatBytes(storage.totalBytes, locale),
            })}
            {movies !== null
              ? ` · ${t("admin.desk.room", {
                  list: t("storage.unit.movies", {
                    count: roughly(movies),
                    value: new Intl.NumberFormat(locale).format(
                      roughly(movies),
                    ),
                  }),
                })}`
              : null}
          </span>
        </Link>
      ) : null}
      {links.map(({ href, key, count, alarming }) => (
        <Link
          key={href}
          href={href}
          className={cn(LINK, "text-sm", alarming && "text-destructive")}
        >
          {t(key, { count })}
        </Link>
      ))}
    </div>
  );
}

/** An empty desk, which is the point of the page: said once, and warmly. */
async function Clear({ t, locale }: { t: Translator; locale: Locale }) {
  const [request, report] = await Promise.all([
    lastRequestAt(),
    lastReportAt(),
  ]);
  const last = [request, report]
    .filter((date): date is Date => date !== null)
    .sort((left, right) => right.getTime() - left.getTime())[0];

  return (
    <div className="flex flex-col items-center gap-6 py-10 text-center sm:py-16">
      <UmbraFigure alt="" className="w-40 sm:w-48" sizes="12rem" />
      <div className="space-y-2">
        <p className="font-heading text-3xl text-balance sm:text-4xl">
          {t("admin.desk.clear")}
        </p>
        {last ? (
          <p className="text-muted-foreground text-base">
            {t("admin.desk.last", { when: since(last, locale) })}
          </p>
        ) : null}
      </div>
    </div>
  );
}
