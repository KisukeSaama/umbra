import { UmbraFigure } from "@/components/brand";
import { LoadingRegion, TextLine } from "@/components/skeletons";
import { SunArea } from "@/components/sun-area";
import { Skeleton } from "@/components/ui/skeleton";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The news before it is read. The title and the dog need nothing and are drawn
 * for real; the sheet under them, and the question after it, stand where they
 * will be filled.
 */
export default async function NewsLoading() {
  const t = await getTranslator();

  return (
    <LoadingRegion label={t("common.loading")}>
      <SunArea>
        <div className="umbra-container pb-[calc(var(--umbra-slant)+1.5rem)] sm:pb-[calc(var(--umbra-slant)+2.5rem)]">
          <div className="flex items-end justify-between gap-4">
            <p className="font-heading py-8 text-[3.25rem] leading-[0.98] text-balance sm:py-12 sm:text-[5rem] lg:self-center xl:text-[6.25rem]">
              {t("news.title")}
            </p>
            <UmbraFigure
              alt=""
              sizes="(min-width: 1024px) 18rem, 10rem"
              className="mt-6 -mb-2 w-36 shrink-0 sm:w-52 lg:mr-12 lg:w-68"
            />
          </div>
          <div className="dark umbra-night relative grid min-h-96 gap-x-24 rounded-3xl px-6 py-8 sm:min-h-80 sm:p-12 lg:grid-cols-2 lg:items-end">
            <div>
              <TextLine size="base" className="w-56" />
              <Skeleton className="mt-4 h-12 w-full max-w-lg sm:h-16" />
              <Skeleton className="mt-2 h-12 w-2/3 max-w-sm sm:h-16" />
            </div>
            <div>
              <TextLine size="base" className="w-full" />
              <TextLine size="base" className="w-3/4" />
              <Skeleton className="mt-7 h-13 w-64 max-w-full rounded-xl" />
            </div>
          </div>
        </div>
      </SunArea>

      <div className="umbra-container grid gap-x-16 gap-y-7 pt-12 pb-8 sm:pt-16 sm:pb-12 lg:grid-cols-2 xl:gap-x-24">
        <div>
          <TextLine size="sm" className="w-20" />
          <Skeleton className="mt-3 h-12 w-full max-w-md sm:h-14" />
          <Skeleton className="mt-2 h-12 w-1/2 sm:h-14" />
        </div>
        <div className="space-y-2.5">
          {[0, 1, 2].map((option) => (
            <Skeleton key={option} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
