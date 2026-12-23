import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Placeholders shaped like what is coming.
 *
 * A skeleton is a promise about layout: when the content lands, nothing should
 * move. So every bar here stands in a box the height of the text line it
 * replaces, and every block borrows the frame of the component it waits for,
 * gutter for gutter. The pieces are deliberately dumb, no hook and no
 * translation, so a route's loading file and a client component can both use
 * them.
 */

/** The text sizes used on the pages: the line box, and the bar drawn in it. */
const LINES = {
  xs: { box: "h-4", bar: "h-2.5" },
  sm: { box: "h-5", bar: "h-3" },
  base: { box: "h-6", bar: "h-3.5" },
  /** A section heading, on the two sizes of `SectionHeading`. */
  h2: { box: "h-7 sm:h-9", bar: "h-5 sm:h-6" },
  /** A title or person heading: text-3xl leading-snug, text-4xl from the small breakpoint up. */
  title: { box: "h-10 sm:h-12", bar: "h-6 sm:h-7" },
  /** The serif page title: text-3xl, text-4xl from the small breakpoint up. */
  h1: { box: "h-9 sm:h-10", bar: "h-6 sm:h-7" },
} as const;

/**
 * One line of text that is not here yet. The width goes on the box, so the
 * bar can be a third of a column or all of it while the line keeps its height.
 */
export function TextLine({
  size = "sm",
  className,
}: {
  size?: keyof typeof LINES;
  className?: string;
}) {
  const line = LINES[size];
  return (
    <div className={cn("flex items-center", line.box, className)}>
      <Skeleton className={cn("w-full", line.bar)} />
    </div>
  );
}

/**
 * The wrapper every loading state sits in. A busy attribute on a div tells a
 * screen reader nothing; a status region with one word in it does.
 */
export function LoadingRegion({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** The header every member page opens with: one serif line and nothing under it. */
export function PageHeaderSkeleton() {
  return <TextLine size="h1" className="w-56 max-w-full" />;
}

/** A section heading with its rail of title cards, gutter and fade included. */
export function ShelfSkeleton({
  count = 6,
  size = "default",
}: {
  count?: number;
  /** Large is the rail of arrivals on the home page. */
  size?: "default" | "large";
}) {
  return (
    <div>
      <TextLine size="h2" className="mb-5 w-40" />
      <div className="umbra-rail -mx-4 flex gap-4 overflow-hidden px-4 pb-2 sm:mx-0 sm:px-0">
        {Array.from({ length: count }, (_, index) => (
          <div
            key={index}
            className={cn(
              "shrink-0",
              size === "large" ? "w-44 sm:w-56" : "w-36 sm:w-44",
            )}
          >
            <Skeleton className="aspect-[2/3] w-full rounded-lg" />
            <TextLine size="sm" className="mt-2.5 w-3/4" />
            <TextLine size="xs" className="w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** A poster beside a title and two lines of detail: a request, a report, a queue entry. */
export function TitleRowSkeleton({
  poster = "w-16 sm:w-20",
}: {
  /** The poster column of the list this stands in for. */
  poster?: string;
}) {
  return (
    <div className="bg-card ring-foreground/10 flex gap-4 rounded-xl p-3 ring-1 sm:gap-5 sm:p-4">
      <Skeleton className={cn("aspect-[2/3] shrink-0 rounded-lg", poster)} />
      <div className="min-w-0 flex-1 space-y-2">
        <TextLine size="base" className="w-1/3" />
        <TextLine size="xs" className="w-2/3" />
        <TextLine size="xs" className="w-1/4" />
      </div>
    </div>
  );
}

/**
 * The requests page: its title and the lines of what is on its way. The dark
 * room of what just arrived is not promised, since most weeks do not have one.
 */
export function ActivitySkeleton() {
  return (
    <>
      <TextLine size="title" className="w-64 max-w-full" />
      <div>
        <TextLine size="h2" className="mb-2 w-40" />
        <div className="divide-border/70 divide-y">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="flex gap-4 py-4 sm:gap-5">
              <Skeleton className="aspect-[2/3] w-14 shrink-0 rounded-md sm:w-16" />
              <div className="grid flex-1 gap-x-10 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] sm:items-center">
                <TextLine size="base" className="w-1/2" />
                <div className="space-y-2">
                  <Skeleton className="h-1 w-full rounded-full" />
                  <TextLine size="sm" className="w-1/2" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/** A card with its title and a few lines of content, on the card's own ring. */
export function CardSkeleton({ lines = 2 }: { lines?: number }) {
  const widths = ["w-full", "w-5/6", "w-2/3"];
  return (
    <div className="bg-card ring-foreground/10 rounded-xl p-4 ring-1">
      <TextLine size="base" className="w-40 max-w-full" />
      <div className="mt-4 space-y-1">
        {Array.from({ length: lines }, (_, index) => (
          <TextLine
            key={index}
            size="sm"
            className={widths[index % widths.length]}
          />
        ))}
      </div>
    </div>
  );
}

/** The night header of a person: the portrait and the name. */
export function PersonSkeleton() {
  return (
    <div className="flex items-end gap-5 pt-6 sm:gap-8">
      <Skeleton className="aspect-[2/3] w-28 shrink-0 rounded-lg sm:w-44" />
      <Skeleton className="mb-3 h-10 w-1/2 sm:h-16" />
    </div>
  );
}

/**
 * The title that leads the discover page, before it is known. The block of
 * words stands at the foot of the room it will be read in, over its two keys.
 */
export function StageLeadSkeleton({ label }: { label: string }) {
  return (
    <LoadingRegion label={label}>
      <div className="flex min-h-[clamp(18rem,calc(100svh-24.5rem),30rem)] flex-col justify-end lg:min-h-[clamp(25rem,calc(100svh-25rem),36rem)]">
        <Skeleton className="h-12 w-4/5 max-w-[30rem] lg:h-20" />
        <TextLine size="base" className="mt-4 w-56" />
        <div className="mt-4 max-w-[34rem]">
          <TextLine size="base" className="w-full" />
          <TextLine size="base" className="w-full" />
          <TextLine size="base" className="w-2/3" />
        </div>
      </div>
      <div className="mt-5 grid min-h-[6.25rem] grid-cols-2 content-start gap-2 sm:mt-7 sm:flex sm:min-h-12 sm:gap-3">
        <Skeleton className="h-12 rounded-lg sm:w-[13.5rem]" />
        <Skeleton className="h-12 rounded-lg sm:w-36" />
      </div>
    </LoadingRegion>
  );
}

/** The two runs under it. */
export function StageRunsSkeleton() {
  return (
    <div
      aria-hidden
      className="umbra-container relative mt-8 grid gap-x-12 gap-y-10 sm:mt-10 lg:grid-cols-2"
    >
      {[0, 1].map((run) => (
        <div key={run} className="min-w-0">
          <TextLine size="base" className="mb-4 w-44" />
          <div className="flex gap-4 overflow-hidden pb-2">
            {[0, 1, 2, 3, 4].map((index) => (
              <div key={index} className="w-32 shrink-0 sm:w-36">
                <Skeleton className="aspect-[2/3] w-full rounded-lg" />
                <TextLine size="sm" className="mt-2.5 w-3/4" />
                <TextLine size="xs" className="w-1/2" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The week's ranking: posters with room kept for the numeral beside each. */
export function RankingSkeleton() {
  return (
    <div>
      <TextLine size="h2" className="mb-5 w-52" />
      <div className="flex gap-3 overflow-hidden pb-2 sm:gap-6">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div key={index} className="shrink-0 pl-14 sm:pl-20">
            <Skeleton className="aspect-[2/3] w-32 rounded-lg sm:w-40" />
            <TextLine size="sm" className="mt-2.5 w-3/4" />
            <TextLine size="xs" className="w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Lines of a small poster and a title, under a heading. */
export function TitleLinesSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div>
      <TextLine size="h2" className="mb-5 w-40" />
      <div className="divide-border/60 divide-y">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="flex items-center gap-4 py-3">
            <Skeleton className="h-9 w-12 shrink-0" />
            <Skeleton className="aspect-[2/3] w-12 shrink-0 rounded-md" />
            <div className="flex-1">
              <TextLine size="sm" className="w-1/2" />
              <TextLine size="xs" className="w-1/4" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The member's own requests, as the home page opens on them: what landed in its
 * lit card, then what is on its way in the open.
 */
export function RequestsRailSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div>
      <TextLine size="h2" className="mb-5 w-40" />
      <div className="umbra-rail -mx-4 flex gap-4 overflow-hidden px-4 pb-2 sm:mx-0 sm:px-0">
        <div className="ring-foreground/10 flex w-76 shrink-0 items-center gap-4 rounded-2xl p-3 pr-5 ring-1 ring-inset sm:w-84">
          <Skeleton className="aspect-[2/3] w-20 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <TextLine size="base" className="w-3/4" />
            <TextLine size="sm" className="w-1/2" />
          </div>
        </div>
        {Array.from({ length: count }, (_, index) => (
          <div
            key={index}
            className="flex w-60 shrink-0 items-center gap-3.5 px-2"
          >
            <Skeleton className="aspect-[2/3] w-14 shrink-0 rounded-md" />
            <div className="flex-1">
              <TextLine size="sm" className="w-3/4" />
              <TextLine size="xs" className="mb-2.5 w-1/3" />
              <Skeleton className="h-1 w-full rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The week on the home page: seven columns on a desk, an agenda on a phone. */
export function WeekSkeleton() {
  return (
    <div>
      <TextLine size="h2" className="mb-5 w-64" />
      <div className="umbra-hairline lg:grid lg:grid-cols-7 lg:border-t">
        {Array.from({ length: 7 }, (_, index) => (
          <div
            key={index}
            className={cn(
              "umbra-hairline gap-5 border-t py-5 lg:block lg:min-h-64 lg:border-t-0 lg:pt-4 lg:pb-2",
              index > 2 ? "hidden" : "flex",
              index > 0 && "lg:border-l lg:pl-4",
            )}
          >
            <div className="w-20 shrink-0 lg:mb-5">
              <TextLine size="sm" className="w-10" />
              <Skeleton className="mt-1 h-9 w-11 lg:h-11" />
            </div>
            <Skeleton className="aspect-[2/3] w-14 rounded-md lg:w-24 xl:w-28 lg:rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A title before the provider has answered: the poster where the screen is wide
 * enough to have one, the name, the one thing to do and the story, at the foot
 * of the night room as the title view draws them.
 */
export function TitleSkeleton() {
  return (
    <div className="flex items-end gap-12">
      <Skeleton className="hidden aspect-[2/3] w-60 shrink-0 rounded-lg lg:block" />
      <div className="min-w-0 flex-1">
        <Skeleton className="h-12 w-3/4 max-w-xl lg:h-20" />
        <TextLine size="base" className="mt-4 w-56" />
        <Skeleton className="mt-6 h-12 w-full rounded-lg sm:w-56" />
        <div className="mt-6 max-w-[62ch]">
          <TextLine size="base" className="w-full" />
          <TextLine size="base" className="w-full" />
          <TextLine size="base" className="w-3/4" />
        </div>
      </div>
    </div>
  );
}
