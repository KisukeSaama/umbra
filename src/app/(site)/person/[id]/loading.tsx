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
      <div className="dark umbra-night">
        <div className="umbra-container pt-5 pb-10 sm:pt-7 sm:pb-14">
          <BackLink fallback="/discover" className="ml-0 pointer-coarse:h-11" />
          <LoadingRegion label={t("common.loading")}>
            <PersonSkeleton />
          </LoadingRegion>
        </div>
      </div>
      <div className="umbra-container py-14 sm:py-20">
        <ShelfSkeleton />
      </div>
    </>
  );
}
