import { AdminArea } from "@/components/admin/area";
import { LoadingRegion, TextLine } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getTranslator } from "@/lib/i18n/server";

/** What is live, on its area, then the notes already published. */
export default async function AnnouncementsLoading() {
  const t = await getTranslator();
  return (
    <LoadingRegion label={t("common.loading")} className="max-w-none!">
      <AdminArea tone="sun">
        <TextLine size="h2" className="mb-4 w-64" />
        <Skeleton className="h-72 rounded-2xl lg:h-52" />
        <div className="mt-10 grid gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <Skeleton className="h-28" />
          <Skeleton className="h-32" />
        </div>
      </AdminArea>
      <div className="max-w-[140rem]">
        <TextLine size="h2" className="mb-4 w-48" />
        <div className="divide-border/70 border-border/70 divide-y border-t">
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="py-4 lg:pl-32">
              <TextLine size="base" className="w-56" />
              <TextLine className="mt-1 w-full max-w-md" />
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
