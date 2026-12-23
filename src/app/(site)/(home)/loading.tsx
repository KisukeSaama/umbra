import { Hero } from "@/components/home/hero";
import {
  LoadingRegion,
  RequestsRailSkeleton,
  ShelfSkeleton,
  WeekSkeleton,
} from "@/components/skeletons";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The home page while it is still reading.
 *
 * The hero needs no data beyond the poster wall behind it, so it is drawn for
 * real straight away: the front door is there before anything is fetched,
 * and only the weather behind it and the word of the day arrive with the page.
 * Below it, the member's requests, the posters and the row of server news, in
 * the frames they will fill.
 *
 * It sits in a group of its own with the home page: one level up it would
 * answer for every page of the site, and opening a title from the search
 * flashed the front door on the way.
 */
export default async function HomeLoading() {
  const t = await getTranslator();

  return (
    <>
      <Hero posters={[]} />
      <LoadingRegion
        label={t("common.loading")}
        className="umbra-container space-y-16 pt-10 pb-16 sm:space-y-20 sm:pt-12 sm:pb-20"
      >
        <RequestsRailSkeleton />
        <ShelfSkeleton count={7} size="large" />
        <WeekSkeleton />
      </LoadingRegion>
    </>
  );
}
