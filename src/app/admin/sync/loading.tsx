import { AdminArea } from "@/components/admin/area";
import { LoadingRegion, TextLine } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getTranslator } from "@/lib/i18n/server";

/** The sentence, then the table of the steps. */
export default async function SyncLoading() {
  const t = await getTranslator();
  return (
    <LoadingRegion label={t("common.loading")} className="max-w-none!">
      <AdminArea tone="night">
        <div className="space-y-4">
          <Skeleton className="h-22 w-[36rem] max-w-full sm:h-30 xl:h-36" />
          <TextLine size="base" className="w-72 max-w-full" />
        </div>
      </AdminArea>
      <div className="max-w-[140rem] divide-border/70 border-border/70 divide-y border-y">
        {[0, 1, 2, 3, 4, 5, 6].map((index) => (
          <div
            key={index}
            className="flex h-19 items-center justify-between gap-6 xl:h-14"
          >
            <TextLine size="base" className="w-40" />
            <TextLine size="sm" className="mr-auto ml-12 hidden w-48 xl:flex" />
            <Skeleton className="h-3 w-28 lg:w-41" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
