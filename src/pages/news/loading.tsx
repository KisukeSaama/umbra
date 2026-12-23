import { LoadingRegion, TextLine } from "@/components/skeletons";
import { SunArea } from "@/components/sun-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslator } from "@/lib/i18n/client";

/**
 * The news before it is read. The title needs nothing and is drawn
 * for real; the sheet under them stands where it will be filled, words on one side
 * and picture on the other.
 */
export default function NewsLoading() {
  const t = useTranslator();

  return (
    <LoadingRegion label={t("common.loading")}>
      <SunArea>
        <div className="umbra-container pb-8 sm:pb-10">
          <p className="umbra-title-1 pt-10 pb-6 text-balance sm:pt-14 sm:pb-8">
            {t("news.title")}
          </p>
          <div className="dark umbra-night umbra-notice grid overflow-hidden rounded-3xl lg:min-h-96 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-none lg:order-last lg:h-auto" />
            <div className="px-6 py-7 sm:p-9">
              <TextLine size="sm" className="w-48" />
              <Skeleton className="mt-2 h-8 w-3/4" />
              <TextLine size="base" className="mt-3 w-full" />
              <TextLine size="base" className="w-full" />
              <TextLine size="base" className="w-2/3" />
            </div>
          </div>
        </div>
      </SunArea>
    </LoadingRegion>
  );
}
