import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { UmbraFigure } from "@/components/brand";
import { SearchButton } from "@/components/command-palette";
import { CheckIcon, ClockIcon, PlayIcon } from "@/components/icons";
import { PlexLink } from "@/components/open-plex";
import { Pagination } from "@/components/pagination";
import { Poster } from "@/components/poster";
import { SectionHeading } from "@/components/section";
import { Timeline } from "@/components/timeline";
import { buttonVariants } from "@/components/ui/button";
import { WithdrawButton } from "@/components/withdraw-button";
import { requireMemberPage } from "@/lib/auth/session";
import { titleDetail, titlePlexLinks } from "@/lib/domain/catalog";
import { askedAt, type FollowUpEntry } from "@/lib/domain/follow-up";
import {
  countReportsFollowedBy,
  listReportsFollowedBy,
  type ReportRow,
} from "@/lib/domain/reports";
import {
  countRequestsBy,
  type FollowUpStage,
  listRequestsBy,
  recentArrivalsFor,
  type RequestRow,
} from "@/lib/domain/requests";
import { formatDate } from "@/lib/format";
import type { Locale, TranslationKey, Translator } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import {
  mergePage,
  mergeWindow,
  paginate,
  parsePage,
  toSearchParams,
} from "@/lib/pagination";
import { isLive, reasonKey } from "@/lib/reports/reasons";
import { ASK_STEPS, REQUEST_STEPS } from "@/lib/requests";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("activity.title") };
}

/**
 * Entries per section. The lists page on their own parameter, so stepping back
 * through old requests does not scroll the reports away underneath.
 */
const PER_PAGE = 10;

/** Finished ones are one line each, three across, and read far less often. */
const PER_SETTLED_PAGE = 9;

/** One large, and as many small beside it as the picture has room for. */
const MAX_ARRIVALS = 5;

/** How long a season that came in is still news, as a title is. */
const ARRIVED_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Where a request stops disappearing.
 *
 * Every entry carries its own id, because that is what a notification points
 * at: following a line in the bell lands on the request or the report it is
 * about rather than at the top of the page.
 *
 * The page answers "where are my things", in the order that question matters.
 * What arrived this week is the end of the wait, so it has the one dark room on
 * the page, its picture and the way to watch it. Then what is on its way, one
 * line each. What waits for room is set apart from it: nothing is moving there,
 * and drawn as a stalled step among the others it read as a fault. What is
 * settled comes last, small.
 *
 * "What you asked for" is one list of two shapes. A missing title is a request
 * row, a missing season is a report row, because the administration works one
 * report queue; but the member pressed "ask for this season" and nothing about
 * that gesture was a report, so listing it under "my reports" answered a
 * question nobody had asked. Both are read separately and interleaved by date,
 * and the reports section keeps what is actually a fault: something is here and
 * something about it is wrong. Somebody who reported nothing never sees it.
 *
 * It is also where a gesture can be taken back, as long as nobody has acted on
 * it. What "nobody has acted on it" means is decided by the domain; the page
 * only asks whether to draw the button.
 *
 * A request taken in hand, or a report taken up, may carry a word from the
 * administration. It is the only sentence on this page nobody translated, it
 * goes one way, and it is gone once the title is on the server or the problem
 * is fixed, where it has nothing left to say.
 *
 * The lists only grow, so they are cut into pages rather than trimmed: an old
 * request is exactly what a member comes back to look up.
 */
export default async function ActivityPage({
  searchParams,
}: PageProps<"/activity">) {
  const account = await requireMemberPage();
  const { t, locale } = await getI18n();

  const params = toSearchParams(await searchParams);
  const [arrivals, live, settled, reportCount] = await Promise.all([
    readArrivals(account.id),
    readEntries(account.id, "live", params.get("requests"), PER_PAGE),
    readEntries(account.id, "settled", params.get("done"), PER_SETTLED_PAGE),
    countReportsFollowedBy(account.id, "fault"),
  ]);
  const reportPage = paginate(
    reportCount,
    parsePage(params.get("reports")),
    PER_PAGE,
  );
  const reports = await listReportsFollowedBy(account.id, {
    limit: reportPage.perPage,
    offset: reportPage.offset,
    nature: "fault",
  });

  // Said once: what stands in the dark room is not repeated among the old ones.
  const shown = new Set(arrivals.map((entry) => rowOf(entry).id));
  const past = settled.entries.filter((entry) => !shown.has(rowOf(entry).id));
  const moving = live.entries.filter((entry) => !onHold(entry));
  const held = live.entries.filter(onHold);

  if (live.page.total + settled.page.total + reportCount === 0)
    return <NothingAsked />;

  return (
    <div className="umbra-container space-y-10 py-8 sm:space-y-12 sm:py-10">
      <h1 className="text-4xl tracking-tight sm:text-5xl">
        {t("activity.title")}
      </h1>

      {arrivals.length > 0 ? (
        <Arrivals entries={arrivals} locale={locale} />
      ) : null}

      <div
        className={cn(
          "grid gap-x-16 gap-y-14",
          reports.length > 0 && "xl:grid-cols-[minmax(0,1fr)_24rem]",
        )}
      >
        <section
          id="requests"
          className="min-w-0 scroll-mt-[var(--umbra-sticky-top)]"
        >
          <SectionHeading title={t("activity.live")} className="mb-2" />
          {moving.length > 0 ? (
            <ul className="divide-border/70 divide-y">
              {moving.map((entry) => (
                <LiveEntry
                  key={rowOf(entry).id}
                  entry={entry}
                  locale={locale}
                />
              ))}
            </ul>
          ) : held.length === 0 ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4 py-4">
              <p className="text-muted-foreground text-base">
                {t("activity.noneLive")}
              </p>
              <SearchButton label={t("activity.find")} />
            </div>
          ) : null}
          {held.length > 0 ? <OnHold entries={held} /> : null}
          <Pagination
            page={live.page}
            pathname="/activity"
            params={params}
            paramKey="requests"
            hash="requests"
            label={t("pagination.requests")}
          />
        </section>

        {reports.length > 0 ? (
          <section
            id="reports"
            className="min-w-0 scroll-mt-[var(--umbra-sticky-top)]"
          >
            <SectionHeading title={t("section.myReports")} className="mb-2" />
            <ul className="divide-border/70 divide-y">
              {reports.map((report) => (
                <ReportEntry key={report.id} report={report} locale={locale} />
              ))}
            </ul>
            <Pagination
              page={reportPage}
              pathname="/activity"
              params={params}
              paramKey="reports"
              hash="reports"
              label={t("pagination.reports")}
            />
          </section>
        ) : null}
      </div>

      {past.length > 0 || settled.page.pageCount > 1 ? (
        <section
          id="done"
          className="border-border/70 scroll-mt-[var(--umbra-sticky-top)] border-t pt-10"
        >
          <SectionHeading title={t("activity.settled")} />
          <ul className="grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {past.map((entry) => (
              <SettledEntry
                key={rowOf(entry).id}
                entry={entry}
                locale={locale}
              />
            ))}
          </ul>
          <Pagination
            page={settled.page}
            pathname="/activity"
            params={params}
            paramKey="done"
            hash="done"
            label={t("pagination.settled")}
          />
        </section>
      ) : null}
    </div>
  );
}

/**
 * Before the first request. The messenger, one question, one way out: an empty
 * list with a heading over it looked like something had failed to load.
 */
async function NothingAsked() {
  const { t } = await getI18n();
  return (
    <div className="umbra-container flex flex-col items-center py-12 text-center sm:py-20">
      <UmbraFigure alt="" sizes="11rem" className="w-32 sm:w-44" />
      <h1 className="mt-8 text-4xl leading-tight tracking-tight sm:text-5xl">
        {t("activity.title")}
      </h1>
      <p className="text-muted-foreground mt-3 mb-8 text-lg text-balance">
        {t("activity.noRequests")}
      </p>
      <SearchButton label={t("activity.find")} />
    </div>
  );
}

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

function rowOf(entry: FollowUpEntry): RequestRow | ReportRow {
  return entry.kind === "request" ? entry.request : entry.ask;
}

/** The season and the episode a report points at, when it points at one. */
function placeOnly(report: ReportRow, t: Translator): string | null {
  const parts = [
    report.seasonNumber !== null
      ? t("report.season", { number: report.seasonNumber })
      : null,
    report.episodeNumber !== null
      ? t("report.episode", { number: report.episodeNumber })
      : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** The part of the title that was asked for; a request is about all of it. */
function seasonOf(entry: FollowUpEntry, t: Translator): string | null {
  return entry.kind === "request" ? null : placeOnly(entry.ask, t);
}

/** The same, with what was missing about it. */
function placeOf(entry: FollowUpEntry, t: Translator): string | null {
  if (entry.kind === "request") return null;
  return [placeOnly(entry.ask, t), t(reasonKey(entry.ask))]
    .filter(Boolean)
    .join(" · ");
}

function onHold(entry: FollowUpEntry): boolean {
  return rowOf(entry).status === "postponed";
}

/** The end of the wait: the newest large, on its picture, the others beside it. */
async function Arrivals({
  entries: [lead, ...others],
  locale,
}: {
  entries: FollowUpEntry[];
  locale: Locale;
}) {
  const { t } = await getI18n();
  const row = rowOf(lead);
  const { media } = row;
  const place = seasonOf(lead, t);
  const plex = await titlePlexLinks(media.kind, media.providerId);

  return (
    <section
      aria-labelledby="arrived"
      className="dark umbra-night relative isolate flex flex-col overflow-hidden rounded-2xl sm:min-h-[24rem] sm:flex-row sm:items-end sm:justify-between lg:min-h-[25rem]"
    >
      <div className="umbra-spotlight relative -z-10 aspect-[16/10] w-full sm:absolute sm:inset-0 sm:aspect-auto">
        {/* The provider holds the picture. The page does not wait for it: the
            title and the way to watch it are already there. */}
        <Suspense fallback={null}>
          <ArrivalPicture media={media} />
        </Suspense>
      </div>

      <div
        id={row.id}
        className="-mt-12 max-w-2xl scroll-mt-[calc(var(--umbra-sticky-top)+1rem)] p-5 sm:mt-0 sm:p-10"
      >
        <h2
          id="arrived"
          className="flex items-center gap-2 text-sm font-medium sm:text-base"
        >
          <CheckIcon className="text-primary" aria-hidden />
          {t("activity.arrived")}
        </h2>
        <p className="font-heading mt-3 text-4xl leading-[1.05] tracking-tight text-balance sm:text-6xl">
          <Link
            href={titleHref(media)}
            className="focus-visible:ring-ring/50 rounded-md decoration-1 underline-offset-8 outline-none hover:underline focus-visible:ring-3"
          >
            {media.title}
          </Link>
        </p>
        <p className="text-muted-foreground mt-3 text-sm">
          {place ? `${place} · ` : ""}
          {t("activity.requestedOn", {
            date: formatDate(row.createdAt, locale),
          })}
        </p>
        {plex ? (
          <PlexLink
            web={plex.web}
            app={plex.app}
            className={buttonVariants({
              size: "lg",
              className: "mt-6 h-11 w-full px-5 sm:w-auto",
            })}
          >
            <PlayIcon />
            {t("title.openPlex")}
          </PlexLink>
        ) : null}
      </div>

      {others.length > 0 ? (
        <div className="border-border mx-5 shrink-0 border-t py-5 sm:mx-0 sm:border-0 sm:p-10">
          <h3 className="mb-3 text-sm font-medium">
            {t("activity.arrivedToo")}
          </h3>
          <ul className="flex gap-3">
            {others.map((entry) => {
              const other = rowOf(entry);
              return (
                <li
                  key={other.id}
                  id={other.id}
                  className="w-16 scroll-mt-[calc(var(--umbra-sticky-top)+1rem)] sm:w-20 lg:w-24"
                >
                  <Link
                    href={titleHref(other.media)}
                    className="group focus-visible:ring-ring/50 block rounded-lg outline-none focus-visible:ring-3"
                  >
                    <Poster
                      src={other.media.posterUrl}
                      alt={other.media.title}
                      sizes="6rem"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

/** The film's own picture, or its poster drawn large when there is none. */
async function ArrivalPicture({ media }: { media: RequestRow["media"] }) {
  const detail = await titleDetail(media.kind, media.providerId).catch(
    (error: unknown) => {
      console.warn("[activity] picture unavailable", error);
      return null;
    },
  );
  const src = detail?.backdropUrl ?? media.posterUrl;
  if (!src) return null;
  return (
    <Image
      src={src}
      alt=""
      fill
      sizes="(min-width: 1440px) 85rem, 100vw"
      className="umbra-fade object-cover object-[center_25%]"
    />
  );
}

/** Something still on its way: one line, its title first, its step after it. */
async function LiveEntry({
  entry,
  locale,
}: {
  entry: FollowUpEntry;
  locale: Locale;
}) {
  const { t } = await getI18n();
  const row = rowOf(entry);
  const request = entry.kind === "request";
  const place = placeOf(entry, t);
  // A request is taken back only while nobody acted on it, an ask while it is
  // live. The domain checks again.
  const leavable = request
    ? row.status === "requested"
    : isLive(entry.ask.status);

  return (
    <Row row={row} poster="w-14 sm:w-16">
      <div className="grid min-w-0 flex-1 gap-x-10 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] sm:items-center">
        <div className="min-w-0">
          <TitleLink media={row.media} />
          {place ? (
            <p className="text-muted-foreground text-sm">{place}</p>
          ) : null}
          {row.adminNote ? <Note>{row.adminNote}</Note> : null}
        </div>
        <Timeline
          status={row.status}
          steps={request ? REQUEST_STEPS : ASK_STEPS}
          prefix={request ? "activity.timeline" : "ask.timeline"}
        >
          <Asked on={row.createdAt} locale={locale} />
          {leavable ? (
            <Above className="ml-auto">
              <WithdrawButton
                endpoint={`/api/${request ? "requests" : "reports"}/${row.id}`}
                label="common.cancel"
                done="status.requestCancelled"
                title={row.media.title}
              />
            </Above>
          ) : null}
        </Timeline>
      </div>
    </Row>
  );
}

/**
 * What waits for room. Nobody is working on it and nothing is wrong with it, so
 * it has no bar and no step: a quiet sheet, the reason once, and the titles.
 */
async function OnHold({ entries }: { entries: FollowUpEntry[] }) {
  const { t } = await getI18n();
  return (
    <div className="bg-secondary/70 mt-6 grid gap-x-10 gap-y-5 rounded-2xl p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center sm:p-6">
      <div>
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <ClockIcon className="text-muted-foreground" aria-hidden />
          {t("activity.onHold")}
        </h3>
        <p className="text-muted-foreground mt-1 max-w-[34ch] text-sm text-pretty">
          {t("activity.onHoldNote")}
        </p>
      </div>
      <ul className="space-y-4">
        {entries.map((entry) => {
          const row = rowOf(entry);
          return (
            <Row key={row.id} row={row} poster="w-11" className="py-0">
              <div className="min-w-0 flex-1 self-center">
                <TitleLink media={row.media} />
                {row.adminNote ? <Note>{row.adminNote}</Note> : null}
              </div>
            </Row>
          );
        })}
      </ul>
    </div>
  );
}

/** Something that has had its answer: the title, and the answer under it. */
async function SettledEntry({
  entry,
  locale,
}: {
  entry: FollowUpEntry;
  locale: Locale;
}) {
  const { t } = await getI18n();
  const row = rowOf(entry);
  const arrived = row.status === "available" || row.status === "resolved";
  const place = seasonOf(entry, t);

  return (
    <Row row={row} poster="w-11" className="py-0">
      <div className="min-w-0 flex-1 self-center">
        <TitleLink media={row.media} note={place} />
        <State done={arrived}>
          {t(
            `${entry.kind === "request" ? "activity" : "ask"}.timeline.${row.status}` as TranslationKey,
          )}
          <Asked on={row.createdAt} locale={locale} />
        </State>
        {row.adminNote ? <Note>{row.adminNote}</Note> : null}
      </div>
    </Row>
  );
}

/** A fault: something is here, and something about it is wrong. */
async function ReportEntry({
  report,
  locale,
}: {
  report: ReportRow;
  locale: Locale;
}) {
  const { t } = await getI18n();
  const live = isLive(report.status);

  return (
    <Row row={report} poster="w-11">
      <div className="min-w-0 flex-1">
        <TitleLink media={report.media} note={placeOnly(report, t)} />
        <p className="text-sm">{t(reasonKey(report))}</p>
        {report.adminNote ? <Note>{report.adminNote}</Note> : null}
        <div className="mt-1 flex items-baseline gap-3">
          <State done={report.status === "resolved"}>
            {t(`report.status.${report.status}` as TranslationKey)}
            <Asked on={report.createdAt} locale={locale} />
          </State>
          {live ? (
            <Above className="ml-auto">
              <WithdrawButton
                endpoint={`/api/reports/${report.id}`}
                label="report.withdraw"
                done="status.reportWithdrawn"
                title={report.media.title}
              />
            </Above>
          ) : null}
        </div>
      </div>
    </Row>
  );
}

/** The line every list of this page is made of: a poster, and what is said. */
function Row({
  row,
  poster,
  className,
  children,
}: {
  row: RequestRow | ReportRow;
  /** Width of the poster column. */
  poster: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <li
      id={row.id}
      className={cn(
        "group has-[a:focus-visible]:ring-ring/50 relative flex scroll-mt-[calc(var(--umbra-sticky-top)+0.5rem)] gap-4 py-4 has-[a:focus-visible]:ring-3 sm:gap-5",
        className,
      )}
    >
      <div className={cn("shrink-0", poster)}>
        <Poster
          src={row.media.posterUrl}
          alt={row.media.title}
          captioned
          sizes="4rem"
          className="rounded-md"
        />
      </div>
      {children}
    </li>
  );
}

/** Where a settled thing ended, on one quiet line. */
function State({
  done,
  children,
}: {
  done: boolean;
  children: React.ReactNode;
}) {
  return (
    <p className="text-muted-foreground flex flex-wrap items-baseline gap-x-2 text-sm">
      {done ? (
        <CheckIcon className="text-primary size-3 self-center" aria-hidden />
      ) : null}
      {children}
    </p>
  );
}

/** The day it was asked: a glance fact, whose verb is only read aloud. */
async function Asked({ on, locale }: { on: Date; locale: Locale }) {
  const { t } = await getI18n();
  const date = formatDate(on, locale);
  const spoken = t("activity.requestedOn", { date });
  return (
    <span className="text-muted-foreground text-xs" title={spoken}>
      <span aria-hidden>{date}</span>
      <span className="sr-only">{spoken}</span>
    </span>
  );
}

/** Where a line of this page leads: the page of the title it is about. */
function titleHref(media: { kind: string; providerId: string }) {
  return `/title/${media.kind}/${media.providerId}`;
}

/**
 * The title of an entry, stretched over the whole entry so the line opens the
 * title wherever it is pressed. Anything else a member can press on the line
 * sits above it in `Above`, so taking a request back never opens the title.
 */
function TitleLink({
  media,
  note,
}: {
  media: RequestRow["media"];
  /** Which part of it, when it is not all of it. The year otherwise. */
  note?: string | null;
}) {
  const aside = note === undefined ? media.year : note;
  return (
    <p className="leading-snug text-pretty">
      <Link
        href={titleHref(media)}
        className="font-semibold outline-none group-hover:underline after:absolute after:inset-0 after:rounded-[inherit]"
      >
        {media.title}
      </Link>
      {aside ? (
        <span className="text-muted-foreground ml-2 text-xs whitespace-nowrap">
          {aside}
        </span>
      ) : null}
    </p>
  );
}

/** What stays pressable on its own above a line that opens a title. */
function Above({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("relative z-10", className)}>{children}</div>;
}

/** A word from the administration, on a request, an ask or a report. */
async function Note({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  return (
    <p className="mt-1.5 max-w-[56ch] text-sm text-pretty">
      <span className="text-muted-foreground">{t("activity.note")}</span>{" "}
      {children}
    </p>
  );
}
