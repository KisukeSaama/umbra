import type { PlainPageProps } from "@/client/page";
import { useRead } from "@/client/query";
import { SearchOnArrival } from "@/components/command-palette";
import { MoodPicker } from "@/components/mood-picker";
import { PageTitle } from "@/components/page-title";
import { Part } from "@/components/part";
import { SectionHeading } from "@/components/section";
import { Shelf } from "@/components/shelf";
import {
  RankingSkeleton,
  ShelfSkeleton,
  TitleLinesSkeleton,
} from "@/components/skeletons";
import { TitleCard } from "@/components/title-card";
import { useI18n } from "@/lib/i18n/client";

import { Ranking } from "./ranking";
import { ReleaseList } from "./release-list";

/**
 * The cosy half of Umbra.
 *
 * It opens on the guided picker, for the evenings where even a shelf is too
 * much: its questions over the lake, then its answer in the dark. Under it, on paper, what there is to
 * browse without a question in mind, each part in the shape of what it says: a
 * ranking is numbered, a personal selection is a run of posters, what is on at
 * the moment is a wall, and cinema releases are read by their date.
 *
 * Every card carries its state, so "is this already here" is answered by
 * looking rather than by searching.
 *
 * Each part comes in on its own. That is not a performance trick: the gateway
 * can refuse one listing and this way it costs a section rather than the page.
 *
 * An address carrying a query comes from a bookmarked `/request?q=`, and it
 * opens the search palette on that query: the link promised a search, so it
 * has to be one.
 */
export default function DiscoverPage({ search }: PlainPageProps) {
  const { t } = useI18n();
  const q = search.get("q");

  return (
    <>
      <PageTitle>{t("discover.title")}</PageTitle>
      {q ? <SearchOnArrival query={q} /> : null}
      <MoodPicker />

      <div className="umbra-container space-y-12 pt-8 pb-12 sm:space-y-16 sm:pt-10 sm:pb-16">
        <Part fallback={<RankingSkeleton />}>
          <Trending />
        </Part>

        <Part fallback={<ShelfSkeleton />}>
          <ForYou />
        </Part>

        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Part fallback={<ShelfSkeleton count={4} />}>
            <Airing />
          </Part>
          <Part fallback={<TitleLinesSkeleton />}>
            <InCinemas />
          </Part>
        </div>

        <Part fallback={<ShelfSkeleton />}>
          <FromYourRequests />
        </Part>
      </div>
    </>
  );
}

function Trending() {
  const { t } = useI18n();
  const items = useRead("trending");
  return <Ranking title={t("section.trending")} items={items} />;
}

function ForYou() {
  const { t } = useI18n();
  const items = useRead("discover/for-you");
  return <Shelf title={t("section.forYou")} items={items} />;
}

function FromYourRequests() {
  const { t } = useI18n();
  const shelf = useRead("discover/from-your-requests");
  if (!shelf) return null;
  return (
    <Shelf
      title={t("section.becauseYouAsked", { title: shelf.seed })}
      items={shelf.items}
    />
  );
}

/** Two rows on a wide screen, beside the cinema listing; one run on a phone. */
function Airing() {
  const { t } = useI18n();
  const items = useRead("discover/airing").slice(0, 8);
  if (items.length === 0) return null;
  return (
    <section className="umbra-fade min-w-0">
      <SectionHeading title={t("section.airing")} />
      <div className="umbra-rail -mx-4 flex snap-x scroll-pl-4 gap-4 overflow-x-auto overscroll-x-contain px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-x-5 sm:gap-y-8 sm:overflow-visible sm:px-0">
        {items.map((item) => (
          <div
            key={item.providerId}
            className="w-40 shrink-0 snap-start sm:w-auto"
          >
            <TitleCard
              kind={item.kind}
              providerId={item.providerId}
              title={item.title}
              year={item.year}
              posterUrl={item.posterUrl}
              voteAverage={item.voteAverage}
              voteCount={item.voteCount}
              availability={item.availability}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function InCinemas() {
  const { t } = useI18n();
  const items = useRead("discover/in-cinemas");
  return <ReleaseList title={t("section.upcoming")} items={items} />;
}
