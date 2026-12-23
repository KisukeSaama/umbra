import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { Errand, Errands } from "@/components/admin/desk/errands";
import { Rail } from "@/components/admin/desk/rail";
import { DeskRailSkeleton } from "@/components/admin/desk/skeleton";
import {
  Triage,
  type TriageDetail,
  type TriageItem,
} from "@/components/admin/desk/triage";
import { AdminHeading } from "@/components/admin/heading";
import {
  place,
  reportMoves,
  requestMoves,
  titleFacts,
} from "@/components/admin/queue-moves";
import { titleHref } from "@/components/admin/queue-table";
import { wanted } from "@/components/admin/report-item";
import { codes, episodeMoves } from "@/components/admin/season-item";
import { since, waitingSince } from "@/components/admin/since";
import { UmbraFigure } from "@/components/brand";
import { formatScore } from "@/components/formatting";
import { ChevronRightIcon } from "@/components/icons";
import { requireStaffPage } from "@/lib/auth/session";
import {
  askedEpisodes,
  estimate,
  foldSeasons,
  missingEpisodes,
  weighs,
} from "@/lib/desk";
import { seasonLengths, typicalWeights } from "@/lib/domain/admin";
import { titleDetail, titleScore } from "@/lib/domain/catalog";
import {
  lastReportAt,
  listReports,
  waitingOnReports,
  type ReportRow,
} from "@/lib/domain/reports";
import {
  lastRequestAt,
  listRequests,
  waitingOnRequests,
  type RequestRow,
} from "@/lib/domain/requests";
import { listEnabledSearchSites } from "@/lib/domain/search-sites";
import { seasonGaps } from "@/lib/domain/season-gap";
import { listOpenSeasons } from "@/lib/domain/series";
import { storageOutlook } from "@/lib/domain/storage";
import { formatDate, formatRuntime } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";
import { getI18n, getTranslator } from "@/lib/i18n/server";
import {
  REPORT_STAGE_STATUSES,
  REQUEST_STAGE_STATUSES,
  compareQueueRows,
} from "@/lib/queue";
import { isAsk, reasonKey } from "@/lib/reports/reasons";
import { searchLinksFor } from "@/lib/search-sites";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("meta.admin", { section: t("admin.nav.dashboard") }) };
}

/** What waits in line under the one in hand, before the queue takes over. */
const IN_LINE = 12;
/** Rows an errand list shows before sending the reader to its queue. */
const SHOWN = 6;
/** What stands under the ask in hand, in line with it. */
const UNDER = "max-w-[145rem] px-4 pt-10 sm:px-6 lg:px-10";
const BESIDE =
  "grid gap-x-16 gap-y-12 xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-x-20";
/** Below this an average is a handful of opinions, as on the title page. */
const SCORE_MIN_VOTES = 20;
const GENRES_SHOWN = 2;

type Row =
  { kind: "request"; row: RequestRow } | { kind: "report"; row: ReportRow };

const oldestFirst = compareQueueRows("oldest");
const byAge = (left: Row, right: Row) => oldestFirst(left.row, right.row);

/**
 * The desk.
 *
 * Opened for two minutes to clear what waits, so the whole of the common work
 * is done here, in the order it is done: answer what is new, go and find what
 * was accepted, put right what was reported. An answer is weighed, so it is
 * given one ask at a time with everything that bears on it in view; an errand
 * is not, so it is a line. Whoever has waited longest comes first, as in the
 * queues, where the rest of each list is found in the same order.
 *
 * The ask in hand has the whole width and its picture; the errands come under
 * it. Beside them, what else an answer or a visit may depend on: see `Rail`.
 */
export default async function AdminDashboardPage() {
  await requireStaffPage();
  const { t, locale } = await getI18n();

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
  const [waitingRequests, waitingReports, gaps, units, lengths] =
    await Promise.all([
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
    ]);

  const toItem = (one: Row): TriageItem => {
    const { media } = one.row;
    const known = lengths.get(media.providerId);
    const shared = {
      id: one.row.id,
      href: titleHref(media),
      title: media.title,
      posterUrl: media.posterUrl,
      facts: titleFacts(media, t),
      since: {
        label: waitingSince(one.row.createdAt, t, locale),
        date: formatDate(one.row.createdAt, locale),
      },
      detail: detailOf(
        media,
        one.kind === "report" ? one.row : null,
        units.episodeBytes,
        t,
        locale,
      ),
    };
    if (one.kind === "request") {
      const { decide: answers, links, menu } = requestMoves(one.row, sites, t);
      return {
        ...shared,
        fault: null,
        waiting: waitingRequests.get(one.row.id) ?? [],
        reasked: one.row.reasked ? t("admin.requests.reasked") : null,
        removed: one.row.removedAt
          ? t("admin.requests.removedBefore", {
              date: formatDate(one.row.removedAt, locale),
            })
          : null,
        size: spare(
          media.kind === "movie"
            ? weighs(units.movieBytes, 1)
            : weighs(units.episodeBytes, missingEpisodes(known)),
        ),
        // A new ask always has its three answers: see `TRANSITIONS`.
        decide: answers!,
        links,
        menu,
      };
    }
    const report = one.row;
    const moves = reportMoves(report, sites, t);
    const gap = gaps.get(report.id);
    return {
      ...shared,
      facts: [place(report, t), gap?.missing ? gap.codes : null]
        .filter(Boolean)
        .join(" · "),
      fault: t(reasonKey(report)),
      waiting: waitingReports.get(report.id) ?? [],
      reasked: null,
      removed: null,
      size: isAsk(report.reason)
        ? spare(
            weighs(
              units.episodeBytes,
              askedEpisodes(report, gap?.missing, known),
            ),
          )
        : null,
      decide: moves.decide!,
      links: moves.links,
      menu: moves.menu,
    };
  };

  const errands = add.length + rest.length;
  const working = errands + faults.length > 0;
  const quiet = decide.length === 0 && !working;

  return (
    <div className="-mx-4 -mt-6 max-w-none! sm:-mx-6 lg:-mx-10 lg:-mt-12">
      <Triage
        id="decide"
        total={decide.length}
        items={inLine.map(toItem)}
        freeBytes={storage?.availableBytes ?? null}
        more={
          decide.length > IN_LINE ? (
            <More links={overflow(decide.slice(IN_LINE), t)} />
          ) : null
        }
        empty={<Clear quiet={quiet} t={t} locale={locale} />}
      />

      <div className={cn(UNDER, working && BESIDE)}>
        {working ? (
          <div className="min-w-0 space-y-12">
            {errands > 0 ? (
              <section aria-labelledby="add">
                <AdminHeading
                  leads
                  id="add"
                  title={t("admin.desk.add")}
                  count={errands}
                  aside={
                    sites.length > 0 ? null : (
                      <Link href="/admin/search-sites" className={LINK}>
                        {t("admin.desk.addSite")}
                      </Link>
                    )
                  }
                />
                <Errands>
                  {addShown.map((one) => {
                    const { media } = one.row;
                    const isRequest = one.kind === "request";
                    const { close, links, menu } = isRequest
                      ? requestMoves(one.row, sites, t)
                      : reportMoves(one.row, sites, t);
                    const missing =
                      isRequest && media.kind === "tv"
                        ? byRequest.get(media.providerId)?.map(codes).join(", ")
                        : undefined;
                    return (
                      <Errand
                        key={one.row.id}
                        media={media}
                        what={
                          isRequest ? (
                            missing ? (
                              <Code>{missing}</Code>
                            ) : (
                              // The year is on the page of the title: here it
                              // would push the wait onto a line of its own.
                              t(
                                media.kind === "movie"
                                  ? "common.movie"
                                  : "common.series",
                              )
                            )
                          ) : (
                            <>
                              {place(one.row, t)}
                              {/* The place says it all of a season missing whole. */}
                              {one.row.reason === "missing_season" &&
                              one.row.seasonNumber !== null ? null : (
                                <>
                                  {" · "}
                                  {wanted(one.row, gaps.get(one.row.id), t)}
                                </>
                              )}
                            </>
                          )
                        }
                        when={<When date={one.row.createdAt} locale={locale} />}
                        note={one.row.adminNote}
                        links={links}
                        // An ask is closed by hand when the sync cannot tell.
                        menu={close ? [close, ...(menu ?? [])] : menu}
                      />
                    );
                  })}
                  {seasonsShown.map((season) => {
                    const only =
                      season.episodes.length === 1 ? season.episodes[0] : null;
                    return (
                      <Errand
                        key={`${season.providerId}:${season.seasonNumber}`}
                        media={{ ...season, kind: "tv" }}
                        what={<Code>{codes(season)}</Code>}
                        when={
                          season.airDate ? (
                            <time
                              dateTime={season.airDate}
                              title={formatDate(season.airDate, locale)}
                            >
                              {t("admin.episodes.airedSince", {
                                when: since(season.airDate, locale),
                              })}
                            </time>
                          ) : null
                        }
                        links={searchLinksFor(sites, {
                          kind: "tv",
                          title: season.title,
                          season: season.seasonNumber,
                          episode: only?.number,
                        })}
                        // Nothing has to be pressed when they are found: the sync
                        // closes each one as it lands. Saying so by hand is in
                        // the menu for one, on the tracker's page for several.
                        menu={only ? episodeMoves(only.taskId, t) : []}
                        open={
                          only
                            ? undefined
                            : {
                                href: "/admin/series#tasks",
                                label: t("admin.row.episodes"),
                              }
                        }
                      />
                    );
                  })}
                </Errands>
                <More
                  links={[
                    ...overflow(add.slice(SHOWN), t, "?stage=doing"),
                    ...(rest.length > seasonsShown.length
                      ? [
                          {
                            href: "/admin/series",
                            label: t("admin.desk.more.seasons", {
                              count: rest.length - seasonsShown.length,
                            }),
                          },
                        ]
                      : []),
                  ]}
                />
              </section>
            ) : null}

            {faults.length > 0 ? (
              <section aria-labelledby="fix">
                <AdminHeading
                  leads
                  id="fix"
                  title={t("admin.desk.fix")}
                  count={faults.length}
                />
                <Errands>
                  {fixShown.map((report) => {
                    const { close, links, menu } = reportMoves(
                      report,
                      sites,
                      t,
                    );
                    return (
                      <Errand
                        key={report.id}
                        media={report.media}
                        lead={t(reasonKey(report))}
                        what={[
                          // The kind and the year of a film add nothing here.
                          report.media.kind === "tv" ? place(report, t) : null,
                          report.status === "in_progress"
                            ? t("report.status.in_progress")
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        when={<When date={report.createdAt} locale={locale} />}
                        note={report.adminNote}
                        close={close}
                        links={links}
                        menu={menu}
                      />
                    );
                  })}
                </Errands>
                <More
                  links={overflow(
                    rowsOf([], faults.slice(SHOWN)),
                    t,
                    "?stage=doing",
                  )}
                />
              </section>
            ) : null}
          </div>
        ) : null}

        <aside className="@container min-w-0">
          <Suspense fallback={<DeskRailSkeleton />}>
            <Rail storage={storage} />
          </Suspense>
        </aside>
      </div>
    </div>
  );
}

function rowsOf(requests: RequestRow[], reports: ReportRow[]): Row[] {
  return [
    ...requests.map((row) => ({ kind: "request" as const, row })),
    ...reports.map((row) => ({ kind: "report" as const, row })),
  ].sort(byAge);
}

const spare = (bytes: number | null) =>
  bytes === null ? null : estimate(bytes);

/**
 * What the provider knows of a title, cut to what the desk shows.
 *
 * Handed over as a promise, so the answers can be given before it is there, and
 * null rather than a failure: a provider that is down takes a few figures away,
 * never the buttons.
 */
async function detailOf(
  media: RequestRow["media"],
  /** The report in hand, when it is not the whole title that is asked for. */
  report: ReportRow | null,
  episodeBytes: number | null,
  t: Translator,
  locale: Locale,
): Promise<TriageDetail | null> {
  try {
    const [detail, score] = await Promise.all([
      titleDetail(media.kind, media.providerId, locale),
      titleScore(media.kind, media.providerId, locale),
    ]);
    const { seasons, runtime } = detail;
    const voteAverage = score?.voteAverage ?? null;
    const episodes = seasons.reduce(
      (total, season) => total + season.episodeCount,
      0,
    );
    const lengths = seasons.map(({ seasonNumber, episodeCount, onServer }) => ({
      seasonNumber,
      listed: episodeCount,
      missing: Math.max(0, episodeCount - onServer),
    }));
    const toFetch = report
      ? isAsk(report.reason)
        ? askedEpisodes(report, undefined, lengths)
        : null
      : missingEpisodes(lengths);
    return {
      genres: detail.genres
        .slice(0, GENRES_SHOWN)
        .map(({ name }) => name)
        .join(", "),
      length:
        media.kind === "movie"
          ? runtime
            ? formatRuntime(runtime)
            : null
          : episodes > 0
            ? t("admin.desk.seasons", { count: seasons.length })
            : null,
      score:
        score && voteAverage !== null && score.voteCount >= SCORE_MIN_VOTES
          ? {
              value: formatScore(voteAverage, locale),
              title: t(
                score.scoreSource === "myanimelist"
                  ? "title.scoreMal"
                  : "title.score",
                { score: formatScore(voteAverage, locale) },
              ),
            }
          : null,
      backdropUrl: detail.backdropUrl,
      size: media.kind === "tv" ? spare(weighs(episodeBytes, toFetch)) : null,
    };
  } catch (error) {
    console.warn(`[desk] no detail providerId=${media.providerId}`, error);
    return null;
  }
}

/** What a list is not showing, told apart by the queue it is found in. */
function overflow(hidden: Row[], t: Translator, query = "") {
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
  "focus-visible:ring-ring inline-flex items-center gap-1 rounded-md text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 pointer-coarse:min-h-11";

function More({ links }: { links: { href: string; label: string }[] }) {
  if (links.length === 0) return null;
  return (
    <p className="mt-2 flex flex-wrap gap-x-6">
      {links.map(({ href, label }) => (
        <Link key={href} href={href} className={LINK}>
          {label}
          <ChevronRightIcon className="size-3" />
        </Link>
      ))}
    </p>
  );
}

function When({ date, locale }: { date: Date; locale: Locale }) {
  return (
    <time dateTime={date.toISOString()} title={formatDate(date, locale)}>
      {since(date, locale)}
    </time>
  );
}

function Code({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[0.9em]">{children}</span>;
}

/** Nobody waiting for an answer, which is the point of the page. */
async function Clear({
  quiet,
  t,
  locale,
}: {
  /** Nothing to fetch nor to put right either. */
  quiet: boolean;
  t: Translator;
  locale: Locale;
}) {
  const [request, report] = await Promise.all([
    lastRequestAt(),
    lastReportAt(),
  ]);
  const last = [request, report]
    .filter((date): date is Date => date !== null)
    .sort((left, right) => right.getTime() - left.getTime())[0];

  return (
    <div className="flex min-h-0 flex-1 flex-col-reverse justify-between gap-6 @xl:flex-row @xl:items-end">
      <div className="space-y-4 @xl:self-center">
        <p className="umbra-heading-1 text-balance">
          {t(quiet ? "admin.desk.clear" : "admin.desk.decideNone")}
        </p>
        {last ? (
          <p className="text-lg font-medium">
            {t("admin.desk.last", { when: since(last, locale) })}
          </p>
        ) : null}
      </div>
      <UmbraFigure
        alt=""
        className="ml-auto w-52 shrink-0 @xl:w-[clamp(16rem,40cqw,24rem)]"
        sizes="24rem"
      />
    </div>
  );
}
