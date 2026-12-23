import { LoadingRegion, TextLine } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The admin column while a section is still reading from the database: the line
 * most sections open with, then the rows of a list. The shell above already
 * draws the heading and the sidebar, so this is content only.
 */
export default async function AdminLoading() {
  const t = await getTranslator();

  return (
    <LoadingRegion label={t("common.loading")} className="space-y-10">
      <Skeleton className="h-9 w-64 max-w-full" />
      <div className="divide-border/70 border-border/70 divide-y border-y">
        {[0, 1, 2, 3, 4].map((index) => (
          <div
            key={index}
            className="flex items-center gap-4 px-4 py-3.5 sm:px-5"
          >
            <Skeleton className="aspect-[2/3] w-12 shrink-0 rounded-md" />
            <div className="min-w-0 flex-1">
              <TextLine size="base" className="w-1/3" />
              <TextLine size="sm" className="w-1/4" />
            </div>
            <Skeleton className="hidden h-8 w-72 rounded-lg xl:block" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
