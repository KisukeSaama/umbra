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
      <div className="umbra-sun umbra-cut-foot @container flex min-h-[max(39rem,calc(100svh-7.5rem))] flex-col px-4 pt-6 pb-[calc(var(--umbra-slant)+1rem)] sm:px-6 lg:min-h-[clamp(44rem,calc(100svh-4rem),60rem)] lg:px-10 lg:pt-10 xl:[clip-path:polygon(0_0,100%_0,calc(100%-3.5rem)_100%,0_100%)]! xl:pr-20 xl:pb-10">
        <Skeleton className="h-9 w-40" />
        <div className="mt-6 flex flex-1 items-start gap-5 @xl:mt-8 @xl:gap-8">
          <div className="min-w-0 flex-1">
            <TextLine size="base" className="w-4/5" />
            <Skeleton className="mt-3 h-24 w-full @xl:h-32" />
            <TextLine size="base" className="mt-3 w-1/2" />
            <Skeleton className="mt-7 h-18 w-full" />
          </div>
          <Skeleton className="aspect-[2/3] w-28 shrink-0 rotate-3 rounded-lg @xl:w-[clamp(12rem,31cqw,21rem)] @xl:rounded-2xl" />
        </div>
        <div className="mt-5 flex gap-2.5 overflow-hidden">
          {[0, 1, 2, 3, 4].map((index) => (
            <Skeleton
              key={index}
              className="aspect-[2/3] w-11 shrink-0 rounded-md @xl:w-16"
            />
          ))}
        </div>
        <div className="mt-4 grid grid-cols-[1.35fr_1fr_1fr] gap-2 @xl:mt-5 @xl:grid-cols-[1.6fr_1fr_1fr] @xl:gap-3">
          {[0, 1, 2].map((index) => (
            <Skeleton
              key={index}
              className="h-14 rounded-xl @xl:h-17 @xl:rounded-2xl"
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
