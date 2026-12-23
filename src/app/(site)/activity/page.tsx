import type { Metadata } from "next";
import Link from "next/link";

import { SearchButton } from "@/components/command-palette";
import { EmptyNote } from "@/components/empty-note";
import { CheckIcon, FlagIcon, RequestIcon } from "@/components/icons";
import { Pagination } from "@/components/pagination";
import { Poster } from "@/components/poster";
import { SectionHeading } from "@/components/section";
import { Timeline } from "@/components/timeline";
import { Badge } from "@/components/ui/badge";
import { WithdrawButton } from "@/components/withdraw-button";
import { requireMemberPage } from "@/lib/auth/session";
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
 * Entries per section. The two lists page on their own parameter, so stepping
 * back through old requests does not scroll the reports away underneath.
 */
const PER_PAGE = 10;

/** Finished ones are one line each, and read far less often. */
const PER_SETTLED_PAGE = 8;

/**
 * Where a request stops disappearing.
 *
 * Every entry carries its own id, because that is what a notification points
 * at: following a line in the bell lands on the request or the report it is
 * about rather than at the top of the page.
 *
 * Asking for something does not end at "request sent". This page is the other
 * end of it: what you asked for and what you reported, on one screen. The
 * notifications stay in the bell, which is where they are already read: a
 * second copy of the same feed here would only make the page longer.
 *
 * "What you asked for" is one list of two shapes. A missing title is a request
 * row, a missing season is a report row, because the administration works one
 * report queue; but the member pressed "ask for this season" and nothing about
 * that gesture was a report, so listing it under "my reports" answered a
 * question nobody had asked. Both are read separately and interleaved by date,
 * and the reports section keeps what is actually a fault: something is here and
 * something about it is wrong.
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
 * What is still on its way comes first and has the room; what has had its
 * answer is a compact list under it, and the faults stand in a column of their
 * own. One list by date buried the request somebody was waiting on under the
 * ones that had arrived weeks ago.
 *
 * The lists only grow: a member who has been here a year has a page of
 * requests nobody rereads. They are cut into pages rather than trimmed, since
 * an old request is exactly what a member comes back to look up.
 */
export default async function ActivityPage({
  searchParams,
}: PageProps<"/activity">) {
  const account = await requireMemberPage();
  const { t, locale } = await getI18n();

  const params = toSearchParams(await searchParams);
  const [live, settled, reportCount] = await Promise.all([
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
  const askedNothing = live.page.total + settled.page.total === 0;

  return (
    <div className="umbra-container space-y-8 py-8 sm:space-y-10 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl tracking-tight sm:text-4xl">
            {t("activity.title")}
          </h1>
        </div>
        <SearchButton label={t("activity.find")} />
      </header>

      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-12">
          <section
            id="requests"
            className="scroll-mt-[var(--umbra-sticky-top)]"
          >
            <SectionHeading
              title={t("activity.live")}
              aside={live.page.total > 0 ? live.page.total : undefined}
            />
            {live.entries.length === 0 ? (
              <EmptyNote icon={RequestIcon}>
                {askedNothing
                  ? `${t("activity.noRequests")} ${t("activity.noRequestsHint")}`
                  : t("activity.noneLive")}
              </EmptyNote>
            ) : (
              <ul className="space-y-3">
                {live.entries.map((entry) => (
                  <LiveEntry
                    key={rowOf(entry).id}
                    entry={entry}
                    locale={locale}
                  />
                ))}
              </ul>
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

          {settled.entries.length > 0 ? (
            <section id="done" className="scroll-mt-[var(--umbra-sticky-top)]">
              <SectionHeading
                title={t("activity.settled")}
                aside={settled.page.total}
              />
              <ul className="divide-border/60 divide-y">
                {settled.entries.map((entry) => (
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

        <section
          id="reports"
          className="min-w-0 scroll-mt-[var(--umbra-sticky-top)]"
        >
          <SectionHeading title={t("section.myReports")} />
          {reports.length === 0 ? (
            <EmptyNote icon={FlagIcon}>
              {t("report.none")} {t("report.noneHint")}
            </EmptyNote>
          ) : (
            <ul className="space-y-3">
              {reports.map((report) => (
                <ReportEntry key={report.id} report={report} locale={locale} />
              ))}
            </ul>
          )}
          <Pagination
            page={reportPage}
            pathname="/activity"
            params={params}
            paramKey="reports"
            hash="reports"
            label={t("pagination.reports")}
          />
        </section>
      </div>
    </div>
  );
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

/** Which part of the title an ask is about; a request is about all of it. */
function placeOf(entry: FollowUpEntry, t: Translator): string | null {
  if (entry.kind === "request") return null;
  const { ask } = entry;
  return [
    ask.seasonNumber !== null
      ? t("report.season", { number: ask.seasonNumber })
      : null,
    ask.episodeNumber !== null
      ? t("report.episode", { number: ask.episodeNumber })
      : null,
    t(reasonKey(ask)),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Something still on its way, given the room its steps and its word need. */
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
    <li
      id={row.id}
      className="group bg-card ring-foreground/10 has-[a:focus-visible]:ring-ring/50 relative flex scroll-mt-[calc(var(--umbra-sticky-top)+0.5rem)] gap-4 rounded-xl p-3 ring-1 has-[a:focus-visible]:ring-3 sm:gap-5 sm:p-4"
    >
      <div className="w-16 shrink-0 sm:w-20">
        <Poster src={row.media.posterUrl} alt={row.media.title} sizes="5rem" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <TitleLink href={titleHref(row.media)}>{row.media.title}</TitleLink>
            {row.media.year ? (
              <span className="text-muted-foreground text-sm">
                {row.media.year}
              </span>
            ) : null}
          </div>
          {place ? (
            <p className="text-muted-foreground text-sm">{place}</p>
          ) : null}
        </div>
        <Timeline
          status={row.status}
          steps={request ? REQUEST_STEPS : ASK_STEPS}
          prefix={request ? "activity.timeline" : "ask.timeline"}
        />
        {row.adminNote ? <Note>{row.adminNote}</Note> : null}
        <div className="mt-auto flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-muted-foreground text-xs">
            {t("activity.requestedOn", {
              date: formatDate(row.createdAt, locale),
            })}
          </p>
          {leavable ? (
            <Above>
              <WithdrawButton
                endpoint={`/api/${request ? "requests" : "reports"}/${row.id}`}
                label="title.cancelRequest"
                done="status.requestCancelled"
              />
            </Above>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/** Something that has had its answer: one line, with the answer at the end. */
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
  const place = placeOf(entry, t);

  return (
    <li
      id={row.id}
      className="group has-[a:focus-visible]:ring-ring/50 relative flex scroll-mt-[calc(var(--umbra-sticky-top)+0.5rem)] items-center gap-3 rounded-md py-2.5 has-[a:focus-visible]:ring-3"
    >
      <div className="w-10 shrink-0">
        <Poster
          src={row.media.posterUrl}
          alt={row.media.title}
          sizes="2.5rem"
          className="rounded-md"
        />
      </div>
      <div className="min-w-0 flex-1">
        <TitleLink href={titleHref(row.media)}>{row.media.title}</TitleLink>
        <p className="text-muted-foreground text-xs">
          {place ? `${place} · ` : ""}
          {t("activity.requestedOn", {
            date: formatDate(row.createdAt, locale),
          })}
        </p>
        {row.adminNote ? <Note className="mt-1.5">{row.adminNote}</Note> : null}
      </div>
      <span
        className={cn(
          "flex shrink-0 items-center gap-1 text-xs",
          arrived ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {arrived ? <CheckIcon className="text-primary size-3" /> : null}
        {t(
          `${entry.kind === "request" ? "activity" : "ask"}.timeline.${row.status}` as TranslationKey,
        )}
      </span>
    </li>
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
    <li
      id={report.id}
      className="group bg-card ring-foreground/10 has-[a:focus-visible]:ring-ring/50 relative scroll-mt-[calc(var(--umbra-sticky-top)+0.5rem)] space-y-2 rounded-xl p-4 ring-1 has-[a:focus-visible]:ring-3"
    >
      <div>
        <TitleLink href={titleHref(report.media)}>
          {report.media.title}
        </TitleLink>
        <p className="text-muted-foreground text-sm">
          {t(reasonKey(report))}
          {report.seasonNumber !== null
            ? ` · ${t("report.season", { number: report.seasonNumber })}`
            : ""}
          {report.episodeNumber !== null
            ? ` · ${t("report.episode", { number: report.episodeNumber })}`
            : ""}
        </p>
      </div>
      {report.adminNote ? <Note>{report.adminNote}</Note> : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Badge variant={live ? "secondary" : "outline"}>
          {t(`report.status.${report.status}` as TranslationKey)}
        </Badge>
        <p className="text-muted-foreground text-xs">
          {formatDate(report.createdAt, locale)}
        </p>
        {live ? (
          <Above className="ml-auto">
            <WithdrawButton
              endpoint={`/api/reports/${report.id}`}
              label="report.withdraw"
              done="status.reportWithdrawn"
            />
          </Above>
        ) : null}
      </div>
    </li>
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
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="font-medium outline-none group-hover:underline after:absolute after:inset-0 after:rounded-[inherit]"
    >
      {children}
    </Link>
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
async function Note({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { t } = await getI18n();
  return (
    <p className={cn("border-border/60 border-l pl-3 text-sm", className)}>
      <span className="text-muted-foreground">{t("activity.note")}</span>{" "}
      {children}
    </p>
  );
}
