import {
  LoadingRegion,
  RankingSkeleton,
  ShelfSkeleton,
  StageLeadSkeleton,
  StageRunsSkeleton,
} from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The discover page before its shelves: the night room with its heading, its
 * moods and the place of the title it will open on, then the page under it.
 * The picker is not drawn for real here, although it needs no data: an answer
 * given to a placeholder would be lost when the page replaced it.
 */
export default async function DiscoverLoading() {
  const t = await getTranslator();

  return (
    <>
      <div className="dark umbra-night overflow-hidden pb-12 sm:pb-16">
        <div className="umbra-container pt-5 sm:pt-8">
          <div className="grid gap-y-2.5 sm:gap-y-4">
            <p className="font-heading text-[2rem] leading-[1.2] tracking-[-0.015em] sm:text-[2.75rem]">
              {t("picker.title")}
            </p>
            <div className="flex gap-2 overflow-hidden py-1">
              {["w-16", "w-24", "w-24", "w-24", "w-28", "w-28", "w-36"].map(
                (width, index) => (
                  <Skeleton
                    key={index}
                    className={`h-10 shrink-0 rounded-full pointer-coarse:h-11 ${width}`}
                  />
                ),
              )}
            </div>
            <Skeleton className="h-11 w-72 rounded-lg lg:hidden" />
          </div>
          <StageLeadSkeleton label={t("common.loading")} />
        </div>
        <StageRunsSkeleton />
      </div>
      <LoadingRegion
        label={t("common.loading")}
        className="umbra-container space-y-16 py-14 sm:space-y-20 sm:py-20"
      >
        <RankingSkeleton />
        <ShelfSkeleton />
      </LoadingRegion>
    </>
  );
}
