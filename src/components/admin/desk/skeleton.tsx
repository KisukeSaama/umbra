"use client";

import { usePathname } from "next/navigation";

import { TextLine } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/** The four small blocks under the work. */
export function DeskRailSkeleton() {
  return (
    <div className="grid content-start gap-x-12 gap-y-12 sm:grid-cols-2">
      {["h-32", "h-44", "h-28"].map((height) => (
        <div key={height}>
          <TextLine size="h2" className="mb-3 w-36" />
          <Skeleton className={height} />
        </div>
      ))}
    </div>
  );
}

/**
 * What a section stands in for while it reads the database: the desk's own
 * shape on the desk, a bar and a list of rows on the sections under it, which
 * share this file with it.
 */
export function AdminSkeleton() {
  const desk = usePathname() === "/admin";
  if (!desk)
    return (
      <div className="max-w-[75rem] space-y-6">
        <div className="flex flex-wrap justify-between gap-3">
          <Skeleton className="h-15 w-full rounded-xl sm:h-12 sm:max-w-md" />
          <Skeleton className="h-11 w-full rounded-xl sm:w-80" />
        </div>
        <Rows count={7} tall />
      </div>
    );

  return (
    <div className="-mx-4 -mt-6 grid sm:-mx-6 lg:-mx-10 lg:-mt-12 xl:grid-cols-[minmax(0,1fr)_clamp(27rem,36%,36rem)] xl:grid-rows-[auto_1fr]">
      <div className="umbra-sun umbra-cut-foot @container flex flex-col px-4 pt-6 pb-[calc(var(--umbra-slant)+1rem)] sm:px-6 lg:px-10 lg:pt-10 xl:[clip-path:polygon(0_0,100%_0,calc(100%-3.5rem)_100%,0_100%)]! xl:pr-20 xl:pb-10">
        <Skeleton className="h-9 w-40" />
        <div className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-5 @xl:gap-x-8">
          <Skeleton className="aspect-[2/3] w-24 rounded-xl @xl:row-span-2 @xl:w-44" />
          <div className="min-w-0 @xl:min-h-49">
            <Skeleton className="h-11 w-4/5" />
            <TextLine size="base" className="mt-3 w-3/5" />
            <TextLine size="base" className="mt-1.5 w-1/2" />
          </div>
          <div className="col-span-full grid max-w-xl grid-cols-[1.2fr_1.2fr_1fr] gap-2 @xl:col-span-1">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-12 rounded-xl" />
            ))}
          </div>
        </div>
        <div className="mt-13 flex gap-2.5 overflow-hidden">
          {[0, 1, 2, 3, 4].map((index) => (
            <Skeleton
              key={index}
              className="aspect-[2/3] w-11 shrink-0 rounded-md @xl:w-14"
            />
          ))}
        </div>
      </div>
      <div className="min-w-0 px-4 pt-8 sm:px-6 lg:px-10 xl:row-span-2 xl:pt-10 xl:pr-8 xl:pl-6">
        <TextLine size="h2" className="mb-4 w-40" />
        <Rows count={7} />
      </div>
      <div className="px-4 pt-12 sm:px-6 lg:px-10 xl:pr-16">
        <DeskRailSkeleton />
      </div>
    </div>
  );
}

function Rows({ count, tall = false }: { count: number; tall?: boolean }) {
  return (
    <div className="divide-border/70 border-border/70 divide-y border-y">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex min-h-20 items-center gap-3 py-2.5">
          <Skeleton className="aspect-[2/3] w-10 shrink-0 rounded-md" />
          <div className="min-w-0 flex-1">
            <TextLine size="base" className="w-2/3 max-w-52" />
            <TextLine size="sm" className="w-1/2 max-w-36" />
          </div>
          <Skeleton
            className={
              tall
                ? "h-10 w-72 rounded-lg max-sm:hidden"
                : "h-10 w-28 rounded-lg"
            }
          />
        </div>
      ))}
    </div>
  );
}
