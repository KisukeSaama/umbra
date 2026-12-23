import Link from "@/components/link";
import { useMemo, type ReactNode } from "react";

import type { PageProps } from "@/client/page";
import { queryClient, readQuery } from "@/client/query";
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
import { AdminTitle } from "@/components/page-title";
import { Part } from "@/components/part";
import { askedEpisodes, estimate, missingEpisodes, weighs } from "@/lib/desk";
import type { ReportRow } from "@/lib/domain/reports";
import type { RequestRow } from "@/lib/domain/requests";
import { formatDate, formatRuntime } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { isAsk, reasonKey } from "@/lib/reports/reasons";
import { searchLinksFor } from "@/lib/search-sites";
import { cn } from "@/lib/utils";
import type { DeskRow, Overflow } from "@/server/pages/desk";

/** What stands under the ask in hand, in line with it. */
const UNDER = "max-w-[145rem] px-4 pt-10 sm:px-6 lg:px-10";
const BESIDE =
  "grid gap-x-16 gap-y-12 xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-x-20";
/** Below this an average is a handful of opinions, as on the title page. */
const SCORE_MIN_VOTES = 20;
const GENRES_SHOWN = 2;
/** What a provider knows of a title does not change while asks are answered. */
const DETAIL_FRESH_MS = 5 * 60_000;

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
export default function AdminDashboardPage({ data }: PageProps<"admin/desk">) {
  const { t, locale } = useI18n();
  const { sites, storage, decide, add, fix } = data;
  const { gaps } = data;

  // Kept as long as the answer is: each one carries a question to the provider.
  const items = useMemo(
    () => data.decide.inLine.map((one) => toItem(one, data, t, locale)),
    [data, t, locale],
  );

  const errands = add.total;
  const working = errands + fix.total > 0;
  const quiet = decide.total === 0 && !working;

  return (
    <div className="-mx-4 -mt-6 max-w-none! sm:-mx-6 lg:-mx-10 lg:-mt-12">
      <AdminTitle section="admin.nav.dashboard" />
      <Triage
        id="decide"
        total={decide.total}
        items={items}
        freeBytes={storage?.availableBytes ?? null}
        more={
          decide.total > decide.inLine.length ? (
            <More links={overflow(decide.hidden, t)} />
          ) : null
        }
        empty={<Clear quiet={quiet} last={data.last} t={t} locale={locale} />}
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
                  {add.shown.map((one) => {
                    const { media } = one.row;
                    const isRequest = one.kind === "request";
                    const { close, links, menu } = isRequest
                      ? requestMoves(one.row, sites, t)
                      : reportMoves(one.row, sites, t);
                    const missing =
                      isRequest && media.kind === "tv"
                        ? add.byRequest
                            .get(media.providerId)
                            ?.map(codes)
                            .join(", ")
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
                  {add.seasons.map((season) => {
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
                    ...overflow(add.hidden, t, "?stage=doing"),
                    ...(add.hiddenSeasons > 0
                      ? [
                          {
                            href: "/admin/series",
                            label: t("admin.desk.more.seasons", {
                              count: add.hiddenSeasons,
                            }),
                          },
                        ]
                      : []),
                  ]}
                />
              </section>
            ) : null}

            {fix.total > 0 ? (
              <section aria-labelledby="fix">
                <AdminHeading
                  leads
                  id="fix"
                  title={t("admin.desk.fix")}
                  count={fix.total}
                />
                <Errands>
                  {fix.shown.map((report) => {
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
                <More links={overflow(fix.hidden, t, "?stage=doing")} />
              </section>
            ) : null}
          </div>
        ) : null}

        <aside className="@container min-w-0">
          <Part fallback={<DeskRailSkeleton />}>
            <Rail />
          </Part>
        </aside>
      </div>
    </div>
  );
}

/** One ask as the desk hands it over, with its answers and what they weigh. */
function toItem(
  one: DeskRow,
  data: PageProps<"admin/desk">["data"],
  t: Translator,
  locale: Locale,
): TriageItem {
  const { sites, waitingRequests, waitingReports, gaps, units, lengths } = data;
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
    const detail = await queryClient.fetchQuery({
      ...readQuery("admin/desk/detail", {
        kind: media.kind,
        id: media.providerId,
      }),
      staleTime: DETAIL_FRESH_MS,
    });
    if (!detail) return null;
    const { seasons, runtime, score } = detail;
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
  } catch {
    return null;
  }
}

/** What a list is not showing, told apart by the queue it is found in. */
function overflow({ requests, reports }: Overflow, t: Translator, query = "") {
  return [
    ...(requests > 0
      ? [
          {
            href: `/admin/requests${query}`,
            label: t("admin.desk.more.requests", { count: requests }),
          },
        ]
      : []),
    ...(reports > 0
      ? [
          {
            href: `/admin/reports${query}`,
            label: t("admin.desk.more.reports", { count: reports }),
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
function Clear({
  quiet,
  last,
  t,
  locale,
}: {
  /** Nothing to fetch nor to put right either. */
  quiet: boolean;
  /** When the last ask came in. */
  last: Date | null;
  t: Translator;
  locale: Locale;
}) {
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
        pose="rest"
        alt=""
        className="ml-auto w-52 shrink-0 @xl:w-[clamp(16rem,40cqw,24rem)]"
        sizes="24rem"
      />
    </div>
  );
}
