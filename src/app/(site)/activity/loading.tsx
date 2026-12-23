import {
  CardSkeleton,
  LoadingRegion,
  PageHeaderSkeleton,
  TextLine,
  TitleRowSkeleton,
} from "@/components/skeletons";
import { getTranslator } from "@/lib/i18n/server";

/** The requests page before its lists: requests, with reports beside them. */
export default async function ActivityLoading() {
  const t = await getTranslator();

  return (
    <LoadingRegion
      label={t("common.loading")}
      className="umbra-container space-y-8 py-8 sm:space-y-10 sm:py-10"
    >
      <PageHeaderSkeleton />

      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div>
          <TextLine size="h2" className="mb-4 w-40" />
          <div className="space-y-3">
            <TitleRowSkeleton />
            <TitleRowSkeleton />
            <TitleRowSkeleton />
          </div>
        </div>
        <div>
          <TextLine size="h2" className="mb-4 w-40" />
          <CardSkeleton lines={1} />
        </div>
      </div>
    </LoadingRegion>
  );
}
