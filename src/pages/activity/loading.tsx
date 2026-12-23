import { UmbraFigure } from "@/components/brand";
import { LoadingRegion, TextLine } from "@/components/skeletons";
import { SunArea } from "@/components/sun-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslator } from "@/lib/i18n/client";

/** The requests page before its list: the band for real, then empty lines. */
export default function ActivityLoading() {
  const t = useTranslator();

  return (
    <LoadingRegion label={t("common.loading")}>
      <SunArea edge="covered">
        <div className="umbra-container grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 pt-3 pb-[calc(var(--umbra-slant)+9rem)] sm:pt-5">
          <p className="umbra-title-2 self-center py-4">
            {t("activity.title")}
          </p>
          <UmbraFigure
            pose="walk"
            alt=""
            sizes="(min-width: 1024px) 13rem, 9rem"
            className="-mb-1 w-28 self-end sm:w-36 lg:mr-10 lg:w-52"
          />
        </div>
      </SunArea>
      <div className="umbra-container relative z-10 -mt-[calc(var(--umbra-slant)+9rem)] pb-10">
        <div className="bg-card ring-foreground/10 divide-foreground/10 divide-y rounded-3xl px-4 py-2 ring-1 sm:px-7">
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="flex items-center gap-4 py-3.5">
              <Skeleton className="aspect-[2/3] w-14 shrink-0 rounded-md" />
              <div className="flex-1">
                <TextLine size="base" className="w-1/3" />
                <TextLine size="sm" className="w-1/4" />
              </div>
              <Skeleton className="h-8 w-36 rounded-full max-sm:hidden" />
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
