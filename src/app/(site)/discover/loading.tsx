import { Skeleton } from "@/components/ui/skeleton";
import {
  LoadingRegion,
  PageHeaderSkeleton,
  ShelfSkeleton,
  TextLine,
} from "@/components/skeletons";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The discover page before its shelves: the header, the picker's frame with
 * its first row of answers, then one rail per shelf the page streams. The
 * picker is not drawn for real here, although it needs no data: an answer
 * given to a placeholder would be lost when the page replaced it.
 */
export default async function DiscoverLoading() {
  const t = await getTranslator();

  return (
    <LoadingRegion
      label={t("common.loading")}
      className="umbra-container space-y-8 py-8 sm:space-y-12 sm:py-10"
    >
      <PageHeaderSkeleton />

      <div className="bg-card ring-foreground/10 grid gap-x-12 gap-y-6 rounded-2xl p-5 ring-1 sm:p-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="space-y-4">
          <TextLine size="h2" className="w-48 max-w-full" />
          <Skeleton className="h-9 w-40 rounded-lg pointer-coarse:h-10" />
        </div>
        <div>
          <TextLine size="sm" className="mb-3 w-40" />
          <div className="flex flex-wrap gap-2">
            {["w-16", "w-16", "w-28"].map((width, index) => (
              <Skeleton
                key={index}
                className={`h-9 rounded-full pointer-coarse:h-10 ${width}`}
              />
            ))}
          </div>
        </div>
      </div>

      <ShelfSkeleton />
      <ShelfSkeleton />
      <ShelfSkeleton />
    </LoadingRegion>
  );
}
