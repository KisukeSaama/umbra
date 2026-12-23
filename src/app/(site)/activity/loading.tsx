import { ActivitySkeleton, LoadingRegion } from "@/components/skeletons";
import { getTranslator } from "@/lib/i18n/server";

/** The requests page before its lists: what arrived, then what is on its way. */
export default async function ActivityLoading() {
  const t = await getTranslator();

  return (
    <LoadingRegion
      label={t("common.loading")}
      className="umbra-container space-y-10 py-8 sm:space-y-12 sm:py-10"
    >
      <ActivitySkeleton />
    </LoadingRegion>
  );
}
