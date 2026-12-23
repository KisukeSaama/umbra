import { LoadingRegion, TextLine } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getTranslator } from "@/lib/i18n/server";

/** The filters, the late shows, then the others by two. */
export default async function SeriesLoading() {
  const t = await getTranslator();
  return (
    <LoadingRegion label={t("common.loading")} className="space-y-8">
      <div className="flex flex-wrap justify-between gap-3">
        <Skeleton className="h-15 w-full rounded-xl sm:h-12 sm:w-[32rem]" />
        <Skeleton className="h-11 w-full rounded-xl sm:w-64" />
      </div>
      <div className="divide-border/70 border-border/70 divide-y border-y">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="flex items-center gap-4 py-4">
            <Skeleton className="aspect-[2/3] w-10 shrink-0 rounded-md" />
            <div className="w-40 shrink-0">
              <TextLine size="base" className="w-2/3" />
              <TextLine size="sm" className="w-full" />
            </div>
            <Skeleton className="hidden h-6 w-56 rounded-md xl:ml-9 xl:block" />
            <Skeleton className="ml-auto hidden h-10 w-48 rounded-lg sm:block" />
          </div>
        ))}
      </div>
      <div className="grid gap-x-12 xl:grid-cols-2">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="border-border/60 flex gap-4 border-b py-3"
          >
            <Skeleton className="aspect-[2/3] w-10 shrink-0 self-start rounded-md" />
            <div className="w-56">
              <TextLine size="base" className="w-2/3" />
              <TextLine size="sm" className="w-1/3" />
              <Skeleton className="mt-1.5 h-6 w-full rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
