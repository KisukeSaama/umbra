import { Hero } from "@/components/home/hero";
import {
  CardSkeleton,
  LoadingRegion,
  RequestsRailSkeleton,
  ShelfSkeleton,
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
 */
export default async function SiteLoading() {
  const t = await getTranslator();

  return (
    <>
      <Hero posters={[]} />
      <LoadingRegion
        label={t("common.loading")}
        className="umbra-container space-y-10 pt-6 pb-8 sm:space-y-14 sm:pb-12"
      >
        <RequestsRailSkeleton />
        <ShelfSkeleton count={8} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <CardSkeleton lines={4} />
          <CardSkeleton lines={4} />
          <CardSkeleton lines={4} />
        </div>
      </LoadingRegion>
    </>
  );
}
