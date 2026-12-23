import type { Metadata } from "next";
import { Suspense } from "react";

import { SearchOnArrival } from "@/components/command-palette";
import { MoodPicker } from "@/components/mood-picker";
import { SectionHeading } from "@/components/section";
import { Shelf } from "@/components/shelf";
import {
  RankingSkeleton,
  ShelfSkeleton,
  TitleLinesSkeleton,
} from "@/components/skeletons";
import { TitleCard } from "@/components/title-card";
import { requireMemberPage } from "@/lib/auth/session";
import {
  airingShelf,
  becauseYouAsked,
  forYouShelf,
  trendingShelf,
  upcomingShelf,
} from "@/lib/domain/discovery";
import { getI18n } from "@/lib/i18n/server";

import { Ranking } from "./ranking";
import { ReleaseList } from "./release-list";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("discover.title") };
}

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
 * Each part streams on its own. That is not a performance trick: the gateway
 * can refuse one listing and this way it costs a section rather than the page.
 *
 * An address carrying a query comes from a bookmarked `/request?q=`, and it
 * opens the search palette on that query: the link promised a search, so it
 * has to be one.
 */
export default async function DiscoverPage({
  searchParams,
}: PageProps<"/discover">) {
  const account = await requireMemberPage();
  const { locale } = await getI18n();
  const { q } = await searchParams;

  return (
    <>
      {typeof q === "string" && q ? <SearchOnArrival query={q} /> : null}
      <MoodPicker />

      <div className="umbra-container space-y-12 pt-8 pb-12 sm:space-y-16 sm:pt-10 sm:pb-16">
        <Suspense fallback={<RankingSkeleton />}>
          <Trending locale={locale} />
        </Suspense>

        <Suspense fallback={<ShelfSkeleton />}>
          <ForYou accountId={account.id} locale={locale} />
        </Suspense>

        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Suspense fallback={<ShelfSkeleton count={4} />}>
            <Airing locale={locale} />
          </Suspense>
          <Suspense fallback={<TitleLinesSkeleton />}>
            <InCinemas locale={locale} />
          </Suspense>
        </div>

        <Suspense fallback={<ShelfSkeleton />}>
          <FromYourRequests accountId={account.id} locale={locale} />
        </Suspense>
      </div>
    </>
  );
}

async function Trending({ locale }: { locale: string }) {
  const { t } = await getI18n();
  return (
    <Ranking
      title={t("section.trending")}
      items={await trendingShelf(locale)}
    />
  );
}

async function ForYou({
  accountId,
  locale,
}: {
  accountId: string;
  locale: string;
}) {
  const { t } = await getI18n();
  return (
    <Shelf
      title={t("section.forYou")}
      items={await forYouShelf(accountId, locale)}
    />
  );
}

/** Fewer than this left over is a remainder, not a selection. */
const WORTH_A_SHELF = 4;

/**
 * What the last request leads to, less what the selection above has already
 * shown: both are drawn from the same tastes, and a title met twice on a page
 * reads as a page that ran out of ideas.
 */
async function FromYourRequests({
  accountId,
  locale,
}: {
  accountId: string;
  locale: string;
}) {
  const { t } = await getI18n();
  const [shelf, shown] = await Promise.all([
    becauseYouAsked(accountId, locale),
    forYouShelf(accountId, locale),
  ]);
  if (!shelf) return null;
  const seen = new Set(shown.map((item) => `${item.kind}:${item.providerId}`));
  const items = shelf.items.filter(
    (item) => !seen.has(`${item.kind}:${item.providerId}`),
  );
  if (items.length < WORTH_A_SHELF) return null;
  return (
    <Shelf
      title={t("section.becauseYouAsked", { title: shelf.seed })}
      items={items}
    />
  );
}

/** Two rows on a wide screen, beside the cinema listing; one run on a phone. */
async function Airing({ locale }: { locale: string }) {
  const { t } = await getI18n();
  const items = (await airingShelf(locale)).slice(0, 8);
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

async function InCinemas({ locale }: { locale: string }) {
  const { t } = await getI18n();
  return (
    <ReleaseList
      title={t("section.upcoming")}
      items={await upcomingShelf(locale)}
    />
  );
}
