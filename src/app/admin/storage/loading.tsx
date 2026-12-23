import { AdminArea } from "@/components/admin/area";
import { LoadingRegion, TextLine } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getTranslator } from "@/lib/i18n/server";

/** The room left and its curve, then the first titles of the ranking. */
export default async function StorageLoading() {
  const t = await getTranslator();

  return (
    <LoadingRegion label={t("common.loading")} className="max-w-none!">
      <AdminArea tone="sun">
        <div className="grid items-end gap-x-14 gap-y-8 md:grid-cols-[auto_minmax(0,1fr)]">
          <div>
            <Skeleton className="h-22 w-60 xl:h-33 xl:w-80" />
            <TextLine size="base" className="mt-2 w-32" />
            <Skeleton className="mt-6 h-10 w-72" />
            <TextLine size="base" className="mt-1 w-48" />
          </div>
          <Skeleton className="h-52 rounded-lg sm:h-68" />
        </div>
      </AdminArea>

      <div className="max-w-[140rem]">
        <TextLine size="h2" className="mb-4 w-72 max-w-full" />
        <Skeleton className="mb-3 h-12 w-96 max-w-full rounded-xl" />
        <div className="divide-border/70 border-border/70 divide-y border-y">
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="flex items-center gap-4 py-3 pl-8">
              <Skeleton className="aspect-[2/3] w-11 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1">
                <TextLine size="base" className="w-1/2" />
                <TextLine size="xs" className="w-1/3" />
              </div>
              <Skeleton className="hidden h-3 w-64 rounded-full md:block" />
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
