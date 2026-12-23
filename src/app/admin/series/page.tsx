import type { Metadata } from "next";
import Link from "next/link";

import { QueueList, QueueRow } from "@/components/admin/queue-row";
import { RowActions } from "@/components/admin/row-actions";
import { episodeMoves } from "@/components/admin/season-item";
import { since } from "@/components/admin/since";
import { TrackSeries } from "@/components/admin/track-series";
import { Pagination } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import { listEnabledSearchSites } from "@/lib/domain/search-sites";
import {
  countTrackedSeries,
  countOpenEpisodeTasks,
  listOpenEpisodeTasks,
  listTrackedSeries,
} from "@/lib/domain/series";
import { formatDate, formatEpisodeCode } from "@/lib/format";
import { requireStaffPage } from "@/lib/auth/session";
import { getI18n, getTranslator } from "@/lib/i18n/server";
import { paginate, parsePage, toSearchParams } from "@/lib/pagination";
import { searchLinksFor } from "@/lib/search-sites";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("meta.admin", { section: t("admin.nav.series") }) };
}

/**
 * Rows per list. The two lists page on their own parameter, so stepping back
 * through the tracked shows does not move the tasks above them.
 */
const PER_PAGE = 30;

const HEADING = "text-xl font-semibold tracking-tight";

/**
 * Series tracker.
 *
 * The work first, in the row the desk and the queues use: the aired episodes
 * the server does not hold, one line each, with the way out to go and find
 * them. A task closes itself when the episode appears, so what automation
 * cannot settle stays in the menu.
 *
 * Under it, the watch those came from: which shows are followed, where each one
 * came from, and the field that adds one by hand.
 *
 * Both are read one page at a time, each on its own parameter: a season that
 * aired into an empty library opens one task per episode, and every task and
 * every show carries buttons of its own. Each list is counted and sliced in
 * the query, so the rows past the page are never read at all.
 */
export default async function AdminSeriesPage({
  searchParams,
}: PageProps<"/admin/series">) {
  await requireStaffPage();
  const { t, locale } = await getI18n();

  const params = toSearchParams(await searchParams);

  const [seriesTotal, taskTotal] = await Promise.all([
    countTrackedSeries(),
    countOpenEpisodeTasks(),
  ]);

  const taskPage = paginate(
    taskTotal,
    parsePage(params.get("tasks")),
    PER_PAGE,
  );
  const seriesPage = paginate(
    seriesTotal,
    parsePage(params.get("series")),
    PER_PAGE,
  );
  const [tasks, series, sites] = await Promise.all([
    listOpenEpisodeTasks({ limit: taskPage.perPage, offset: taskPage.offset }),
    listTrackedSeries({ limit: seriesPage.perPage, offset: seriesPage.offset }),
    listEnabledSearchSites(),
  ]);

  return (
    <div className="space-y-12 sm:space-y-14">
      <section id="tasks" className="scroll-mt-36 lg:scroll-mt-24">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className={HEADING}>
            {t("admin.episodes.tasks")}
            <span className="text-muted-foreground ml-2.5 font-normal tabular-nums">
              {taskTotal}
            </span>
          </h2>
          <Pagination
            page={taskPage}
            pathname="/admin/series"
            params={params}
            paramKey="tasks"
            hash="tasks"
            label={t("pagination.tasks")}
            compact
          />
        </div>

        {taskTotal === 0 ? (
          <p className="text-muted-foreground text-base">
            {t("admin.episodes.empty")}
          </p>
        ) : (
          <QueueList>
            {tasks.map((task) => (
              <QueueRow
                key={task.id}
                media={{
                  kind: "tv",
                  providerId: task.providerId,
                  title: task.seriesTitle,
                  posterUrl: task.posterUrl,
                }}
                facts={
                  <span className="font-mono text-[0.9em]">
                    {formatEpisodeCode(task.seasonNumber, task.episodeNumber)}
                  </span>
                }
                meta={[
                  task.airDate
                    ? t("admin.episodes.airedSince", {
                        when: since(task.airDate, locale),
                      })
                    : null,
                  task.episodeTitle,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                actions={{
                  links: searchLinksFor(sites, {
                    kind: "tv",
                    title: task.seriesTitle,
                    season: task.seasonNumber,
                    episode: task.episodeNumber,
                  }),
                  menu: episodeMoves(task.id, t),
                }}
              />
            ))}
          </QueueList>
        )}

        <Pagination
          page={taskPage}
          pathname="/admin/series"
          params={params}
          paramKey="tasks"
          hash="tasks"
          label={t("pagination.tasks")}
        />
      </section>

      <section id="series" className="scroll-mt-36 lg:scroll-mt-24">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h2 className={HEADING}>
            {t("admin.series.tracked")}
            <span className="text-muted-foreground ml-2.5 font-normal tabular-nums">
              {seriesTotal}
            </span>
          </h2>
          <Pagination
            page={seriesPage}
            pathname="/admin/series"
            params={params}
            paramKey="series"
            hash="series"
            label={t("pagination.series")}
            compact
          />
        </div>

        <TrackSeries />

        {seriesTotal === 0 ? (
          <p className="text-muted-foreground mt-4 text-base">
            {t("admin.series.empty")}
          </p>
        ) : (
          <ul className="divide-border/70 border-border/70 mt-5 divide-y border-y">
            {series.map((show) => (
              <li
                key={show.id}
                className="flex items-center gap-3 py-2.5 transition-opacity data-leaving:opacity-40"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 items-center gap-2 text-base font-medium">
                    <Link
                      href={`/title/tv/${show.providerId}`}
                      className="focus-visible:ring-ring/50 truncate rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3"
                    >
                      {show.title}
                    </Link>
                    {show.missing > 0 ? (
                      <Badge variant="secondary">
                        {t("admin.series.missing", { count: show.missing })}
                      </Badge>
                    ) : null}
                    {show.enabled ? null : (
                      <Badge variant="outline">
                        {t("admin.series.paused")}
                      </Badge>
                    )}
                  </p>
                  <p className="text-muted-foreground truncate text-sm">
                    {[
                      show.fromRequest
                        ? t("admin.series.fromRequest")
                        : t("admin.series.manual"),
                      show.providerStatus,
                      `${t("admin.series.lastSync")}: ${
                        show.lastSyncedAt
                          ? formatDate(show.lastSyncedAt, locale)
                          : t("admin.series.never")
                      }`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <RowActions
                  title={show.title}
                  menu={[
                    {
                      label: show.enabled
                        ? t("admin.series.pause")
                        : t("admin.series.resume"),
                      url: `/api/admin/series/${show.id}`,
                      body: { enabled: !show.enabled },
                    },
                    {
                      label: t("admin.series.remove"),
                      url: `/api/admin/series/${show.id}`,
                      method: "DELETE",
                      confirm: t("admin.series.removeConfirm", {
                        title: show.title,
                      }),
                      done: t("admin.series.removed"),
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        )}

        <Pagination
          page={seriesPage}
          pathname="/admin/series"
          params={params}
          paramKey="series"
          hash="series"
          label={t("pagination.series")}
        />
      </section>
    </div>
  );
}
