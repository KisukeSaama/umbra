import { PickerOpening } from "@/components/mood-picker";
import {
  LoadingRegion,
  RankingSkeleton,
  ShelfSkeleton,
} from "@/components/skeletons";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The discover page before its shelves: the first question of the picker, which
 * needs no data and is drawn for real though out of reach, or the dark it is
 * coming back to, then the page under it.
 */
export default async function DiscoverLoading() {
  const t = await getTranslator();

  return (
    <>
      <PickerOpening />
      <LoadingRegion
        label={t("common.loading")}
        className="umbra-container space-y-16 pt-10 pb-14 sm:space-y-24 sm:pt-14 sm:pb-20"
      >
        <RankingSkeleton />
        <ShelfSkeleton />
      </LoadingRegion>
    </>
  );
}
