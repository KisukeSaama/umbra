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
        className="umbra-container space-y-12 pt-8 pb-12 sm:space-y-16 sm:pt-10 sm:pb-16"
      >
        <RankingSkeleton />
        <ShelfSkeleton />
      </LoadingRegion>
    </>
  );
}
