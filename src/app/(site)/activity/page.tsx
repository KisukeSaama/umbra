import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { UmbraFigure } from "@/components/brand";
import { SearchButton } from "@/components/command-palette";
import { CheckIcon, ClockIcon, PlayIcon } from "@/components/icons";
import { PlexLink } from "@/components/open-plex";
import { Pagination } from "@/components/pagination";
import { Poster } from "@/components/poster";
import { SectionHeading } from "@/components/section";
import { SunMessage } from "@/components/sun-message";
import { SunArea } from "@/components/sun-area";
import { Timeline } from "@/components/timeline";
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

/** Finished ones are one line each, three across, and read far less often. */
const PER_SETTLED_PAGE = 9;

/** One large, and as many small beside it as the picture has room for. */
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
 * The page answers "where are my things", in the order that question matters.
 * The orange area carries one title and one only: what arrived this week, with
 * the way to watch it, or else the request that is furthest along. The others
 * follow on paper, each with its step. What waits for room is set apart from
 * them: nothing is moving there, and drawn as a stalled step among the others
 * it read as a fault. What is settled comes last, small.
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

  // Said once: what stands in the orange area is not repeated under it. Only the
  // first page lends it a title, or stepping back would change what leads.
  const next =
    arrivals.length === 0 && live.page.page === 1
      ? furthest(live.entries)
      : undefined;
  const shown = new Set(arrivals.map((entry) => rowOf(entry).id));
  const past = settled.entries.filter((entry) => !shown.has(rowOf(entry).id));
  const waiting = live.entries.filter((entry) => entry !== next);
  const moving = waiting.filter((entry) => !onHold(entry));
  const held = waiting.filter(onHold);

  if (live.page.total + settled.page.total + reportCount === 0)
    return <NothingAsked />;

  return (
    <>
      <SunArea>
        <div className="umbra-container grid grid-cols-1 gap-x-16 pt-8 pb-[calc(var(--umbra-slant)+2.5rem)] sm:pt-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_1fr] lg:pt-14 lg:pb-[calc(var(--umbra-slant)+3rem)]">
          <h1 className="text-5xl leading-none sm:text-6xl">
            {t("activity.title")}
          </h1>
          {arrivals.length > 0 ? (
            <Arrivals entries={arrivals} locale={locale} />
          ) : next ? (
            <Underway entry={next} locale={locale} />
          ) : (
            <>
              <div className="mt-6 lg:mt-8">
                <p className="text-xl">{t("activity.noneLive")}</p>
                <Find label={t("activity.find")} />
              </div>
              <UmbraFigure
                alt=""
                sizes="18rem"
                className="mt-4 -mb-10 ml-auto w-44 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:-mb-12 lg:w-72"
              />
            </>
          )}
        </div>
      </SunArea>

      <div className="umbra-container space-y-16 pt-10 pb-8 sm:space-y-24 sm:pt-14 sm:pb-12">
        {moving.length > 0 || held.length > 0 || live.page.pageCount > 1 ? (
          <section
            id="requests"
            className="scroll-mt-[var(--umbra-sticky-top)]"
          >
            <SectionHeading
              title={t("activity.live")}
              className="mb-8 sm:mb-10"
            />
            {moving.length > 0 ? (
              <ul className="grid gap-x-16 gap-y-10 sm:gap-y-12 lg:grid-cols-2">
                {moving.map((entry) => (
                  <LiveEntry
                    key={rowOf(entry).id}
                    entry={entry}
                    locale={locale}
                  />
                ))}
              </ul>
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
        ) : null}

        {reports.length > 0 ? (
          <section id="reports" className="scroll-mt-[var(--umbra-sticky-top)]">
            <SectionHeading
              title={t("section.myReports")}
              className="mb-8 sm:mb-10"
            />
            <ul className="grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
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

        {past.length > 0 || settled.page.pageCount > 1 ? (
          <section id="done" className="scroll-mt-[var(--umbra-sticky-top)]">
            <SectionHeading title={t("activity.settled")} />
            <ul className="grid gap-x-12 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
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
    </>
  );
}

/** Before the first request: the page is the question, and one way to answer. */
async function NothingAsked() {
  const { t } = await getI18n();
  return (
    <SunMessage title={t("activity.title")} hint={t("activity.noRequests")}>
      <Find label={t("activity.find")} />
    </SunMessage>
  );
}

/** The one button of an orange area with nothing in it yet, at its full size. */
function Find({ label }: { label: string }) {
  return (
    <div className="mt-8 [&>button]:h-13 [&>button]:rounded-xl [&>button]:px-6 [&>button]:text-base">
      <SearchButton label={label} />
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

/** The request closest to being here, the newest of them when several are. */
function furthest(entries: FollowUpEntry[]): FollowUpEntry | undefined {
  const rank = (entry: FollowUpEntry) => {
    if (onHold(entry)) return -1;
    const steps: readonly string[] =
      entry.kind === "request" ? REQUEST_STEPS : ASK_STEPS;
    return steps.indexOf(rowOf(entry).status);
  };
  return entries.reduce<FollowUpEntry | undefined>(
    (best, entry) => (best && rank(best) >= rank(entry) ? best : entry),
    undefined,
  );
}

/**
 * The one title of the orange area: its poster, its name, and what is said of
 * it. The poster hangs a little askew, which is what tells it from the rows of
 * posters everywhere else.
 */
function Lead({
  row,
  above,
  children,
}: {
  row: RequestRow | ReportRow;
  /** The state, on the line over the title, when nothing under it says it. */
  above: ReactNode;
  children: ReactNode;
}) {
  const { media } = row;
  return (
    <>
      <Link
        href={titleHref(media)}
        tabIndex={-1}
        aria-hidden
        className="group mt-8 mr-3 mb-8 ml-auto block w-48 rotate-3 sm:w-56 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:my-2 lg:mr-8 lg:w-[clamp(17rem,23vw,21rem)]"
      >
        <Poster
          src={media.posterUrl}
          alt={media.title}
          captioned
          preload
          sizes="(min-width: 1024px) 21rem, 14rem"
          className="rounded-2xl border-0 shadow-2xl"
        />
      </Link>
      <div
        id={row.id}
        className="min-w-0 scroll-mt-[calc(var(--umbra-sticky-top)+1rem)] lg:mt-10"
      >
        {above ? (
          <p className="mb-3 flex flex-wrap items-center gap-x-2 text-lg font-medium">
            {above}
          </p>
        ) : null}
        <h2 className="font-heading text-[3.25rem] leading-[0.98] text-balance [overflow-wrap:anywhere] sm:text-7xl xl:text-[5.5rem]">
          <Link
            href={titleHref(media)}
            className="focus-visible:ring-ring/50 rounded-md decoration-2 underline-offset-8 outline-none hover:underline focus-visible:ring-3"
          >
            {media.title}
          </Link>
        </h2>
        {children}
      </div>
    </>
  );
}

/** The end of the wait: the newest large, the others small under its button. */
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
    <Lead
      row={row}
      above={
        <>
          <CheckIcon className="size-5" aria-hidden />
          {t("activity.arrived")}
        </>
      }
    >
      <p className="mt-4 text-base">
        {place ? `${place} · ` : ""}
        {t("activity.requestedOn", { date: formatDate(row.createdAt, locale) })}
      </p>
      {plex ? (
        <PlexLink
          web={plex.web}
          app={plex.app}
          className={buttonVariants({
            size: "lg",
            className: "mt-8 h-14 w-full rounded-xl px-7 text-lg sm:w-auto",
          })}
        >
          <PlayIcon />
          {t("title.openPlex")}
        </PlexLink>
      ) : null}

      {others.length > 0 ? (
        <div className="mt-10">
          <h3 className="mb-3 text-base font-medium">
            {t("activity.arrivedToo")}
          </h3>
          <ul className="flex gap-3">
            {others.map((entry) => {
              const other = rowOf(entry);
              return (
                <li
                  key={other.id}
                  id={other.id}
                  className="w-20 min-w-0 scroll-mt-[calc(var(--umbra-sticky-top)+1rem)] sm:w-24"
                >
                  <Link
                    href={titleHref(other.media)}
                    className="group focus-visible:ring-ring/50 block rounded-lg outline-none focus-visible:ring-3"
                  >
                    <Poster
                      src={other.media.posterUrl}
                      alt={other.media.title}
                      sizes="6rem"
                      className="border-0"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </Lead>
  );
}

/** Nothing arrived this week: the request furthest along, and where it stands. */
async function Underway({
  entry,
  locale,
}: {
  entry: FollowUpEntry;
  locale: Locale;
}) {
  const { t } = await getI18n();
  const row = rowOf(entry);
  const place = placeOf(entry, t);
  const held = onHold(entry);

  return (
    <Lead
      row={row}
      above={
        held ? (
          <>
            <ClockIcon className="size-5" aria-hidden />
            {t("activity.onHold")}
          </>
        ) : null
      }
    >
      {place ? <p className="mt-4 text-base">{place}</p> : null}
      {held ? (
        <p className="mt-4 max-w-[34ch] text-lg text-pretty">
          {t("activity.onHoldNote")}
        </p>
      ) : (
        <div className="mt-8 max-w-xl">
          <Timeline status={row.status} {...stepsOf(entry)} named />
        </div>
      )}
      {row.adminNote ? <Note>{row.adminNote}</Note> : null}
      <p className="mt-6 flex flex-wrap items-baseline gap-x-5 text-base">
        {t("activity.requestedOn", { date: formatDate(row.createdAt, locale) })}
        <Withdraw entry={entry} />
      </p>
    </Lead>
  );
}

/** A season and a title go through the same steps under two sets of names. */
function stepsOf(entry: FollowUpEntry) {
  return entry.kind === "request"
    ? { steps: REQUEST_STEPS, prefix: "activity.timeline" }
    : { steps: ASK_STEPS, prefix: "ask.timeline" };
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

/** Something still on its way: its poster, its name, and the step it is at. */
async function LiveEntry({
  entry,
  locale,
}: {
  entry: FollowUpEntry;
  locale: Locale;
}) {
  const { t } = await getI18n();
  const row = rowOf(entry);
  const place = placeOf(entry, t);

  return (
    <Row row={row} poster="w-24 sm:w-32" className="gap-5 sm:gap-7">
      <div className="min-w-0 flex-1 self-center">
        <TitleLink media={row.media} large />
        {place ? (
          <p className="text-muted-foreground mt-1 text-sm">{place}</p>
        ) : null}
        <div className="mt-4">
          <Timeline status={row.status} {...stepsOf(entry)}>
            <Asked on={row.createdAt} locale={locale} />
            <Above className="ml-auto">
              <Withdraw entry={entry} />
            </Above>
          </Timeline>
        </div>
        {row.adminNote ? <Note>{row.adminNote}</Note> : null}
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
    <div className="bg-secondary mt-12 grid gap-x-16 gap-y-6 rounded-3xl p-6 first:mt-0 sm:p-8 lg:grid-cols-2 lg:items-center lg:px-10">
      <div>
        <h3 className="font-heading text-2xl leading-tight sm:text-3xl">
          {t("activity.onHold")}
        </h3>
        <p className="mt-2 max-w-[38ch] text-base text-pretty">
          {t("activity.onHoldNote")}
        </p>
      </div>
      <ul className="space-y-4">
        {entries.map((entry) => {
          const row = rowOf(entry);
          return (
            <Row key={row.id} row={row} poster="w-16">
              <div className="min-w-0 flex-1 self-center">
                <TitleLink media={row.media} large />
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
    <Row row={row} poster="w-12">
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
    <Row row={report} poster="w-20">
      <div className="min-w-0 flex-1">
        <TitleLink media={report.media} note={placeOnly(report, t)} />
        <p className="mt-0.5 text-base text-pretty">{t(reasonKey(report))}</p>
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
        "group has-[a:focus-visible]:ring-ring/50 relative flex scroll-mt-[calc(var(--umbra-sticky-top)+1rem)] gap-4 rounded-lg has-[a:focus-visible]:ring-3 sm:gap-5",
        className,
      )}
    >
      <div className={cn("shrink-0", poster)}>
        <Poster
          src={row.media.posterUrl}
          alt={row.media.title}
          captioned
          sizes="8rem"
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
  large = false,
}: {
  media: RequestRow["media"];
  large?: boolean;
  /** Which part of it, when it is not all of it. The year otherwise. */
  note?: string | null;
}) {
  const aside = note === undefined ? media.year : note;
  return (
    <p
      className={cn(
        large
          ? "font-heading text-2xl leading-tight text-balance sm:text-[2rem]"
          : "leading-snug font-semibold text-pretty",
      )}
    >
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
    <p className="mt-2 max-w-[56ch] text-base text-pretty">
      <span className="text-muted-foreground">{t("activity.note")}</span>{" "}
      {children}
    </p>
  );
}
