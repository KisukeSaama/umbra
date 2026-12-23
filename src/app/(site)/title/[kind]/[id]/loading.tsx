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
      <div
        data-umbra-top="night"
        className="dark umbra-night umbra-cut-foot dark:[--background:var(--card)]!"
      >
        <div className="umbra-container flex min-h-[34rem] flex-col justify-between gap-10 pt-5 pb-[calc(var(--umbra-slant)+2rem)] sm:pt-7 lg:min-h-[clamp(38rem,calc(100svh-6rem),60rem)]">
          <div>
            <BackLink
              fallback="/discover"
              className="ml-0 h-11 rounded-xl px-4 pointer-coarse:h-11"
            />
          </div>
          <LoadingRegion label={t("common.loading")}>
            <TitleSkeleton />
          </LoadingRegion>
        </div>
      </div>
      <div className="umbra-container pt-8 pb-14 sm:pt-12 sm:pb-20">
        <ShelfSkeleton />
      </div>
    </>
  );
}
