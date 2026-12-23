import { LoadingRegion, TextLine } from "@/components/skeletons";
import { SunArea } from "@/components/sun-area";
import { Skeleton } from "@/components/ui/skeleton";
import { getTranslator } from "@/lib/i18n/server";

/** The requests page before its lists: the title that leads, then the others. */
export default async function ActivityLoading() {
  const t = await getTranslator();

  return (
    <LoadingRegion label={t("common.loading")}>
      <SunArea>
        <div className="umbra-container grid grid-cols-1 gap-x-16 pt-6 pb-[calc(var(--umbra-slant)+1.5rem)] lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_1fr] lg:pt-8">
          <p className="umbra-title-2">{t("activity.title")}</p>
          <div className="mr-3 ml-auto w-40 rotate-3 max-lg:hidden lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:my-2 lg:mr-8 lg:w-60">
            <Skeleton className="aspect-[2/3] w-full rounded-2xl" />
          </div>
          <div className="mt-5 lg:mt-7">
            <TextLine size="base" className="w-56" />
            <Skeleton className="mt-3 h-14 w-4/5 max-w-xl xl:h-22" />
            <TextLine size="base" className="mt-4 w-40" />
            <Skeleton className="mt-5 h-13 w-full rounded-xl sm:w-60" />
          </div>
        </div>
      </SunArea>

      <div className="umbra-container pt-8 pb-8 sm:pt-10 sm:pb-10">
        <TextLine size="h2" className="mb-6 w-40" />
        <div className="grid gap-x-16 gap-y-8 lg:grid-cols-2">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="flex items-center gap-5 sm:gap-7">
              <Skeleton className="aspect-[2/3] w-24 shrink-0 rounded-lg sm:w-32" />
              <div className="flex-1">
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="mt-4 h-2.5 w-full rounded-full" />
                <TextLine size="base" className="mt-2 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
