import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { UmbraFigure } from "@/components/brand";
import { SearchButton } from "@/components/command-palette";
import {
  CheckIcon,
  ClockIcon,
  PlayIcon,
  SparkleIcon,
} from "@/components/icons";
import { PlexLink } from "@/components/open-plex";
import { Pagination } from "@/components/pagination";
import { Poster } from "@/components/poster";
import { SunArea } from "@/components/sun-area";
import { StepBar } from "@/components/step-bar";
import { buttonVariants } from "@/components/ui/button";
import { WithdrawButton } from "@/components/withdraw-button";
import { requireMemberPage } from "@/lib/auth/session";
import { titlePlexLinks } from "@/lib/domain/catalog";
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

/** Finished ones are read far less often, and stand in the narrow column. */
const PER_SETTLED_PAGE = 5;

/** What landed this week, before what is still on its way. */
const MAX_ARRIVALS = 6;

/** How long a season that came in is still news, as a title is. */
const ARRIVED_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Where a request stops disappearing.
 *
 * Every entry carries its own id, because that is what a notification points
 * at: following a line in the bell lands on the request or the report it is
 * about rather than at the top of the page.
 *
 * The page answers "where are my things", and it answers like an order being
 * followed: one list, one line a title, the same thing always in the same place.
 * What it is on the left, where it has got to in the middle, what can be done
 * about it on the right. What has landed comes first, with the way to watch it,
 * then what is on its way, then what waits for room, where nothing is moving.
 * What was reported and what is over stand beside it, out of the way.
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

  // What landed is said on the first page only, and not again among the past.
  const first = live.page.page === 1;
  const shown = new Set(arrivals.map((entry) => rowOf(entry).id));
  const past = settled.entries.filter((entry) => !shown.has(rowOf(entry).id));
  const current = [
    ...(first ? arrivals : []),
    ...live.entries.filter((entry) => !onHold(entry)),
    ...live.entries.filter(onHold),
  ];
  const beside =
    reports.length > 0 || past.length > 0 || settled.page.pageCount > 1;

  if (live.page.total + settled.page.total + reportCount === 0)
    return <NothingAsked />;

  return (
    <>
      <Band />

      <div
        className={cn(
          "umbra-container relative z-10 -mt-[calc(var(--umbra-slant)+9rem)] grid items-start gap-4 pb-8 sm:gap-5 sm:pb-10",
          beside && "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
        )}
      >
        <section
          id="requests"
          aria-label={t("activity.title")}
          className={cn(SHEET, "scroll-mt-[var(--umbra-sticky-top)] py-2")}
        >
          {current.length > 0 ? (
            <ul className="divide-foreground/10 divide-y">
              {current.map((entry) => (
                <CurrentEntry
                  key={rowOf(entry).id}
                  entry={entry}
                  locale={locale}
                />
              ))}
            </ul>
          ) : (
            <p className="py-6 text-base">{t("activity.noneLive")}</p>
          )}
          <Pagination
            page={live.page}
            pathname="/activity"
            params={params}
            paramKey="requests"
            hash="requests"
            label={t("pagination.requests")}
          />
        </section>

        {beside ? (
          <div className="grid gap-4 sm:gap-5">
            {reports.length > 0 ? (
              <section
                id="reports"
                className={cn(
                  SHEET,
                  "scroll-mt-[var(--umbra-sticky-top)] pt-5 pb-2",
                )}
              >
                <h2 className="umbra-heading-3 mb-1">
                  {t("section.myReports")}
                </h2>
                <ul className="divide-foreground/10 divide-y">
                  {reports.map((report) => (
                    <ReportEntry
                      key={report.id}
                      report={report}
                      locale={locale}
                    />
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

            {past.length > 0 || settled.page.pageCount > 1 ? (
              <section
                id="done"
                className={cn(
                  SHEET,
                  "scroll-mt-[var(--umbra-sticky-top)] pt-5 pb-2",
                )}
              >
                <h2 className="umbra-heading-3 mb-1">
                  {t("activity.settled")}
                </h2>
                <ul className="divide-foreground/10 divide-y">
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
        ) : null}
      </div>
    </>
  );
}

/** The sheet a list lies on, the one the home page has for the same subject. */
const SHEET =
  "bg-card ring-foreground/10 min-w-0 rounded-3xl px-4 ring-1 sm:px-7";

/** The name of the page and the way to ask for more, the list coming over it. */
async function Band() {
  const { t } = await getI18n();
  return (
    <SunArea edge="covered">
      <div className="umbra-container grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 pt-3 pb-[calc(var(--umbra-slant)+9rem)] sm:pt-5">
        <div className="flex flex-col items-start gap-3 self-center py-4 sm:flex-row sm:items-center sm:gap-6">
          <h1 className="umbra-title-2">{t("activity.title")}</h1>
          <SearchButton label={t("activity.find")} />
        </div>
        <UmbraFigure
          alt=""
          sizes="(min-width: 1024px) 10rem, 6rem"
          className="-mb-1 w-24 self-end sm:w-28 lg:mr-10 lg:w-36"
        />
      </div>
    </SunArea>
  );
}

/** Before the first request: the same page, its sheet asking the question. */
async function NothingAsked() {
  const { t } = await getI18n();
  return (
    <>
      <Band />
      <div className="umbra-container relative z-10 -mt-[calc(var(--umbra-slant)+9rem)] pb-10">
        <div className={cn(SHEET, "py-10 sm:py-14")}>
          <p className="umbra-heading-2 text-balance">
            {t("activity.noRequests")}
          </p>
          <Link
            href="/discover"
            className={cn(buttonVariants({ size: "lg" }), "mt-5")}
          >
            <SparkleIcon />
            {t("picker.open")}
          </Link>
        </div>
      </div>
    </>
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

/**
 * Taking it back. A request only while nobody acted on it, an ask while it is
 * live. The domain checks again.
 */
function Withdraw({ entry }: { entry: FollowUpEntry }) {
  const row = rowOf(entry);
  const request = entry.kind === "request";
  if (request ? row.status !== "requested" : !isLive(entry.ask.status))
    return null;
  return (
    <WithdrawButton
      endpoint={`/api/${request ? "requests" : "reports"}/${row.id}`}
      label="common.cancel"
      done="status.requestCancelled"
      title={row.media.title}
    />
  );
}

/**
 * One title being followed. Four places, the same on every line: the poster, the
 * title, the state, the act. On a phone the last two go under the title.
 */
async function CurrentEntry({
  entry,
  locale,
}: {
  entry: FollowUpEntry;
  locale: Locale;
}) {
  const { t } = await getI18n();
  const row = rowOf(entry);
  const { media } = row;
  const request = entry.kind === "request";
  const steps: readonly string[] = request ? REQUEST_STEPS : ASK_STEPS;
  const reached = steps.indexOf(row.status);
  const here = reached === steps.length - 1;
  const held = onHold(entry);
  const plex = here ? await titlePlexLinks(media.kind, media.providerId) : null;

  return (
    <Row row={row} poster="w-14">
      <div className="grid min-w-0 flex-1 items-center gap-x-6 gap-y-2.5 self-center sm:grid-cols-[minmax(0,1fr)_11rem_10.5rem]">
        <div className="min-w-0">
          <TitleLink media={media} />
          <p className="text-muted-foreground text-sm">
            {[
              here ? seasonOf(entry, t) : placeOf(entry, t),
              t("activity.requestedOn", {
                date: formatDate(row.createdAt, locale),
              }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {row.adminNote ? <Note>{row.adminNote}</Note> : null}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:contents">
          {" "}
          {here ? (
            <p className="bg-primary text-primary-foreground night:bg-lit night:text-lit-foreground flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium">
              <CheckIcon className="size-3.5" aria-hidden />
              {t("home.arrived")}
            </p>
          ) : held ? (
            <p
              title={t("activity.onHoldNote")}
              className="flex items-center gap-1.5 text-sm font-medium"
            >
              <ClockIcon className="size-4 shrink-0" aria-hidden />
              {t("activity.onHold")}
            </p>
          ) : (
            <div className="w-36 text-sm font-medium sm:w-40">
              {t(
                `${request ? "activity" : "ask"}.timeline.${row.status}` as TranslationKey,
              )}
              <StepBar
                reached={reached}
                total={steps.length}
                className="mt-1.5"
              />
            </div>
          )}
          <Above className="empty:hidden sm:justify-self-end">
            {plex ? (
              <PlexLink
                web={plex.web}
                app={plex.app}
                className={buttonVariants({ variant: "secondary" })}
              >
                <PlayIcon />
                {t("title.openPlex")}
              </PlexLink>
            ) : null}
            {here ? null : <Withdraw entry={entry} />}
          </Above>
        </div>{" "}
      </div>
    </Row>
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
    <Row row={row} poster="w-11">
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
        <p className="mt-0.5 text-sm text-pretty">{t(reasonKey(report))}</p>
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
  children: ReactNode;
}) {
  return (
    <li
      id={row.id}
      className={cn(
        "group has-[a:focus-visible]:ring-ring relative flex scroll-mt-[calc(var(--umbra-sticky-top)+1rem)] gap-4 py-3.5 has-[a:focus-visible]:rounded-lg has-[a:focus-visible]:ring-3",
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
function State({ done, children }: { done: boolean; children: ReactNode }) {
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
    <span className="text-muted-foreground text-sm" title={spoken}>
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
    <p className="leading-snug font-semibold text-pretty">
      <Link
        href={titleHref(media)}
        className="outline-none group-hover:underline after:absolute after:inset-0 after:rounded-[inherit]"
      >
        {media.title}
      </Link>
      {aside ? (
        <span className="text-muted-foreground ml-2 font-sans text-sm font-normal tracking-normal whitespace-nowrap">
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
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("relative z-10", className)}>{children}</div>;
}

/** A word from the administration, on a request, an ask or a report. */
async function Note({ children }: { children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <p className="mt-1 max-w-[56ch] text-sm text-pretty">
      <span className="text-muted-foreground">{t("activity.note")}</span>{" "}
      {children}
    </p>
  );
}
