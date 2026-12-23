import { BackLink } from "@/components/back-link";
import {
  LoadingRegion,
  PersonSkeleton,
  ShelfSkeleton,
} from "@/components/skeletons";
import { getTranslator } from "@/lib/i18n/server";

/** A person reached by their address, before the provider has answered. */
export default async function PersonLoading() {
  const t = await getTranslator();

  return (
    <>
      <div
        data-umbra-top="night"
        className="dark umbra-night umbra-cut-foot dark:[--background:var(--card)]!"
      >
        <div className="umbra-container pt-5 pb-[calc(var(--umbra-slant)+2rem)] sm:pt-7">
          <BackLink
            fallback="/discover"
            className="ml-0 h-11 rounded-xl px-4 pointer-coarse:h-11"
          />
          <LoadingRegion label={t("common.loading")}>
            <PersonSkeleton />
          </LoadingRegion>
        </div>
      </div>
      <div className="umbra-container pt-8 pb-14 sm:pt-12 sm:pb-20">
        <ShelfSkeleton />
      </div>
    </>
  );
}
