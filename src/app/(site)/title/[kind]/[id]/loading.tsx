import { BackLink } from "@/components/back-link";
import {
  LoadingRegion,
  ShelfSkeleton,
  TitleSkeleton,
} from "@/components/skeletons";
import { getTranslator } from "@/lib/i18n/server";

/**
 * A title reached by its address, before the provider has answered. The way
 * back needs no data, so it is drawn for real and works from the first paint.
 */
export default async function TitleLoading() {
  const t = await getTranslator();

  return (
    <>
      <div className="dark umbra-night">
        <div className="umbra-container flex min-h-[34rem] flex-col justify-between gap-10 pt-5 pb-10 sm:pt-7 sm:pb-14 lg:min-h-[min(48rem,calc(100svh-7rem))]">
          <div>
            <BackLink
              fallback="/discover"
              className="ml-0 pointer-coarse:h-11"
            />
          </div>
          <LoadingRegion label={t("common.loading")}>
            <TitleSkeleton />
          </LoadingRegion>
        </div>
      </div>
      <div className="umbra-container py-14 sm:py-20">
        <ShelfSkeleton />
      </div>
    </>
  );
}
