import { LoadingRegion, TextLine } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The news before it is read: the dark room with the block beside it, then the
 * first month with its posters and two short notes, each where it will stand.
 */
export default async function NewsLoading() {
  const t = await getTranslator();

  return (
    <LoadingRegion
      label={t("common.loading")}
      className="umbra-container py-8 sm:py-12"
    >
      <TextLine size="h1" className="mb-6 w-48 sm:mb-8 sm:h-12" />

      <div className="grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <Skeleton className="-mx-4 h-[36rem] rounded-none sm:mx-0 sm:rounded-2xl xl:h-[37rem]" />
        <div>
          <TextLine size="h2" className="mb-5 w-44" />
          <div className="bg-card ring-foreground/10 rounded-2xl p-5 ring-1 sm:p-6">
            <TextLine size="base" className="w-3/4" />
            <div className="mt-5 space-y-2">
              {[0, 1, 2].map((option) => (
                <Skeleton key={option} className="h-12 w-full rounded-xl" />
              ))}
            </div>
            <TextLine size="sm" className="mt-4 w-1/2" />
          </div>
        </div>
      </div>

      <div className="mt-16 sm:mt-20 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-x-12">
        <TextLine size="title" className="mb-5 w-40" />
        <div className="min-w-0">
          <div className="-mx-4 flex gap-2.5 overflow-hidden px-4 py-1 sm:mx-0 sm:gap-3 sm:px-0">
            {Array.from({ length: 10 }, (_, index) => (
              <Skeleton
                key={index}
                className="aspect-[2/3] w-24 shrink-0 rounded-lg lg:w-auto lg:max-w-32 lg:flex-1 lg:shrink"
              />
            ))}
          </div>
          <div className="divide-foreground/10 mt-8 divide-y">
            {[0, 1].map((note) => (
              <div
                key={note}
                className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 py-7 first:pt-1 sm:grid-cols-[3.5rem_minmax(0,1fr)] sm:py-8 sm:first:pt-1"
              >
                <TextLine size="base" className="w-6" />
                <div>
                  <TextLine size="base" className="w-56 max-w-full" />
                  <TextLine size="base" className="mt-2 w-full max-w-md" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
