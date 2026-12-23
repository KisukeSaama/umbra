import { LoadingRegion, TextLine } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslator } from "@/lib/i18n/client";

/** A few rows. */
export default function SearchSitesLoading() {
  const t = useTranslator();
  return (
    <LoadingRegion label={t("common.loading")}>
      <div className="divide-border/70 border-border/70 divide-y border-y">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex items-center min-h-20 gap-5 py-4">
            <div className="min-w-0 flex-1 pl-11">
              <TextLine size="base" className="w-28" />
              <TextLine className="mt-1 w-full max-w-72" />
            </div>
            <Skeleton className="h-10 w-44 rounded-lg" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
