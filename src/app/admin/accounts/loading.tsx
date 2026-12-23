import { LoadingRegion, TextLine } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getTranslator } from "@/lib/i18n/server";

/** The team, then the members. */
export default async function AccountsLoading() {
  const t = await getTranslator();
  return (
    <LoadingRegion label={t("common.loading")}>
      <div className="space-y-12">
        <section>
          <TextLine size="h2" className="mb-4 w-32" />
          <div className="divide-border/70 border-border/70 divide-y border-y">
            <Line />
            <Line />
          </div>
        </section>
        <section>
          <TextLine size="h2" className="mb-4 w-40" />
          <div className="divide-border/70 border-border/70 divide-y border-y">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <Line key={index} />
            ))}
          </div>
        </section>
      </div>
    </LoadingRegion>
  );
}

function Line() {
  return (
    <div className="flex min-h-16 items-center gap-3 py-2">
      <Skeleton className="size-9 shrink-0 rounded-full" />
      <TextLine size="base" className="w-32" />
      <TextLine className="ml-auto w-24" />
    </div>
  );
}
