import type { Metadata } from "next";

import { BAR_SEARCH, FilterLink, Filters } from "@/components/admin/filters";
import { PageAction } from "@/components/admin/page-action";
import { PinnedBar } from "@/components/admin/pinned-bar";
import { SearchBox } from "@/components/admin/search-box";
import { ShowRow } from "@/components/admin/series/show-row";
import { TrackSeries } from "@/components/admin/track-series";
import { Pagination } from "@/components/pagination";
import { requireStaffPage } from "@/lib/auth/session";
import { listEnabledSearchSites } from "@/lib/domain/search-sites";
import { countTracker, listTracker } from "@/lib/domain/series";
import { dayKey } from "@/lib/format";
import { getI18n, getTranslator } from "@/lib/i18n/server";
import { paginate, parsePage, toSearchParams } from "@/lib/pagination";
import { parseQueueSearch, queueSearchTerms } from "@/lib/queue";
import {
  parseTrackerFilter,
  TRACKER_FILTERS,
  type TrackerFilter,
} from "@/lib/tracker";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("meta.admin", { section: t("admin.nav.series") }) };
}

const PER_PAGE = 30;
const PATHNAME = "/admin/series";

/**
 * Series tracker.
 *
 * One list of shows, each with its season drawn: what is here, what is
 * missing, what is to come. The missing episodes used to be a list of their
 * own above the shows they belong to, which said everything twice and the
 * thirteen episodes of one season thirteen times.
 *
 * What lacks something stands at the top, oldest gap first, and is the work. Under it the shows that need nothing, lower and closer together.
 * Nothing has to be pressed once an episode is found: the sync closes its task
 * as it lands.
 */
export default async function AdminSeriesPage({
  searchParams,
}: PageProps<"/admin/series">) {
  await requireStaffPage();
  const { t, locale } = await getI18n();

  const params = toSearchParams(await searchParams);
  const filter = parseTrackerFilter(params.get("show"));
  const name = parseQueueSearch(params.get("q"));
  const terms = queueSearchTerms(name);

  const counts = await countTracker(terms);
  const page = paginate(
    counts[filter],
    parsePage(params.get("page")),
    PER_PAGE,
  );
  const [shows, sites] = await Promise.all([
    listTracker({ filter, terms, limit: page.perPage, offset: page.offset }),
    listEnabledSearchSites(),
  ]);

  // The desk's own day, the one the calendar is compared with.
  const day = dayKey();
  const late = shows.filter(({ missing }) => missing > 0);
  const quiet = shows.filter(({ missing }) => missing === 0);
  const rows = (list: typeof shows) =>
    list.map((show) => (
      <ShowRow
        key={show.id}
        show={show}
        sites={sites}
        day={day}
        t={t}
        locale={locale}
      />
    ));

  const hrefOf = (one: TrackerFilter) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (one === "all") next.delete("show");
    else next.set("show", one);
    return `${PATHNAME}${next.size ? `?${next}` : ""}`;
  };

  return (
    <>
      <PageAction>
        <TrackSeries />
      </PageAction>

      <PinnedBar
        showing={params.toString()}
        className="flex flex-wrap items-center gap-x-4 gap-y-3 lg:py-2"
      >
        <Filters label={t("admin.series.filter")}>
          {TRACKER_FILTERS.map((one) => (
            <FilterLink
              key={one}
              href={hrefOf(one)}
              active={one === filter}
              count={counts[one]}
            >
              {t(`admin.series.filter.${one}`)}
            </FilterLink>
          ))}
        </Filters>
        <SearchBox
          pathname={PATHNAME}
          query={params.toString()}
          search={name}
          placeholder={t("admin.series.name")}
          label={t("admin.series.find")}
          className={BAR_SEARCH}
        />
        <Pagination
          page={page}
          pathname={PATHNAME}
          params={params}
          label={t("pagination.series")}
          compact
          still
        />
      </PinnedBar>

      {/* The two anchors the page has always had: other screens link to them. */}
      <div
        id="tasks"
        className="scroll-mt-36 space-y-10 lg:scroll-mt-[calc(5rem+var(--umbra-bar,3.75rem))]"
      >
        {late.length > 0 ? (
          <ul className="divide-border/70 border-border/70 divide-y border-y">
            {rows(late)}
          </ul>
        ) : null}
        {quiet.length > 0 ? (
          <ul
            id="series"
            className="grid scroll-mt-36 lg:scroll-mt-[calc(5rem+var(--umbra-bar,3.75rem))] xl:grid-cols-2 xl:gap-x-12 min-[110rem]:grid-cols-3"
          >
            {rows(quiet)}
          </ul>
        ) : null}
        {shows.length === 0 ? (
          <p className="text-muted-foreground py-6 text-base">
            {t(
              name
                ? "admin.series.noMatch"
                : filter === "behind"
                  ? "admin.episodes.empty"
                  : filter === "all"
                    ? "admin.series.empty"
                    : "admin.series.emptyFilter",
            )}
          </p>
        ) : null}
      </div>

      <Pagination
        page={page}
        pathname={PATHNAME}
        params={params}
        label={t("pagination.series")}
        still
      />
    </>
  );
}
