import { Hero } from "@/components/home/hero";
import {
  LoadingRegion,
  OpeningSkeleton,
  ShelfSkeleton,
  WeekSkeleton,
} from "@/components/skeletons";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The home page while it is still reading.
 *
 * The opening is drawn for real straight away, with the frames of the news and
 * of the requests standing across its edge, then the posters and the week.
 *
 * It sits in a group of its own with the home page: one level up it would
 * answer for every page of the site, and opening a title from the search
 * flashed the front door on the way.
 */
export default async function HomeLoading() {
  const t = await getTranslator();

  return (
    <>
      <Hero>
        <OpeningSkeleton />
      </Hero>
      <LoadingRegion
        label={t("common.loading")}
        className="umbra-container space-y-12 pt-9 pb-12 sm:space-y-14 sm:pb-16"
      >
        <ShelfSkeleton count={7} />
        <WeekSkeleton />
      </LoadingRegion>
    </>
  );
}
