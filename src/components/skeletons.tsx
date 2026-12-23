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
  xs: { box: "h-5", bar: "h-2.5" },
  sm: { box: "h-6", bar: "h-3" },
  base: { box: "h-[1.6875rem]", bar: "h-3.5" },
  /** A section heading, `umbra-heading-2`. */
  h2: {
    box: "h-[calc(var(--heading-size-2)*var(--heading-line-2))]",
    bar: "h-5",
  },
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

/**
 * The words under a poster: a name on one line or two, then its facts. The room
 * for two is kept either way. Shared with `TitleCard`, so the two never part.
 */
export const CARD_LINES = "mt-2.5 min-h-[4.125rem]";

function CardLinesSkeleton() {
  return (
    <div className={CARD_LINES}>
      <TextLine size="sm" className="w-3/4" />
      <TextLine size="xs" className="w-1/2" />
    </div>
  );
}

/** A section heading with its rail of title cards, gutter and fade included. */
export function ShelfSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div>
      <TextLine size="h2" className="mb-4 w-40" />
      <div className="umbra-rail -mx-4 flex gap-4 overflow-hidden px-4 pb-2 sm:mx-0 sm:px-0">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="w-36 shrink-0 sm:w-48">
            <Skeleton className="aspect-[2/3] w-full rounded-lg" />
            <CardLinesSkeleton />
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
    <div className="flex items-end gap-5 pt-6 sm:gap-10 sm:pt-8">
      <Skeleton className="aspect-[2/3] w-32 shrink-0 rounded-lg sm:w-56 lg:w-72" />
      <Skeleton className="mb-1 h-[calc(var(--title-size-1)*var(--title-line-1))] w-1/2 rounded-lg" />
    </div>
  );
}

/**
 * The title a picker leads to, before it is known: the block of words at the
 * foot of the room it will be read in, over its two keys. The room itself
 * belongs to the picker, and this fills it.
 */
export function StageLeadSkeleton({ label }: { label: string }) {
  return (
    <LoadingRegion label={label} className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col justify-end pt-40 lg:pt-16">
        <Skeleton className="h-[calc(var(--title-size-1)*var(--title-line-1))] w-4/5 max-w-[36rem] rounded-lg" />
        <TextLine size="base" className="mt-4 w-56" />
        <div className="mt-4 max-w-[36rem]">
          <TextLine size="base" className="w-full" />
          <TextLine size="base" className="w-full" />
          <TextLine size="base" className="w-2/3" />
        </div>
      </div>
      <div className="mt-5 grid min-h-[6.75rem] grid-cols-2 content-start gap-2 sm:mt-7 sm:flex sm:min-h-13 sm:gap-3">
        <Skeleton className="h-13 rounded-xl sm:w-[14.5rem]" />
        <Skeleton className="h-13 rounded-xl sm:w-44" />
      </div>
    </LoadingRegion>
  );
}

/** The two runs under it. */
export function StageRunsSkeleton() {
  return (
    <div
      aria-hidden
      className="umbra-container relative mt-6 grid gap-x-12 gap-y-12 sm:mt-10 lg:grid-cols-2"
    >
      {[0, 1].map((run) => (
        <div key={run} className="min-w-0">
          <TextLine size="h2" className="mb-4 w-44" />
          <div className="flex gap-4 overflow-hidden pb-2">
            {[0, 1, 2, 3, 4].map((index) => (
              <div key={index} className="w-36 shrink-0 sm:w-44">
                <Skeleton className="aspect-[2/3] w-full rounded-lg" />
                <CardLinesSkeleton />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The week's ranking: room for the number beside each, the first one leading. */
export function RankingSkeleton() {
  return (
    <div>
      <TextLine size="h2" className="mb-4 w-52" />
      <div className="flex gap-4 overflow-hidden pb-2">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div
            key={index}
            className={cn("shrink-0 self-end", "pl-10 sm:pr-4 sm:pl-15")}
          >
            <Skeleton
              className={cn("aspect-[2/3] rounded-lg", "w-36 sm:w-44")}
            />
            <CardLinesSkeleton />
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
      <TextLine size="h2" className="mb-4 w-40" />
      <div className="space-y-6">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="flex items-center gap-4">
            <div className="w-14 shrink-0 sm:w-20">
              <Skeleton className="h-14 w-12 sm:w-16" />
            </div>
            <Skeleton className="aspect-[2/3] w-14 shrink-0 rounded-md sm:w-18" />
            <div className="flex-1">
              <TextLine size="base" className="w-1/2" />
              <TextLine size="xs" className="w-1/4" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The two sheets the home page opens on: the news, then one's requests. */
export function OpeningSkeleton() {
  return (
    <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="dark umbra-night dark:bg-card! min-h-72 rounded-3xl p-5 sm:p-7">
        <TextLine size="sm" className="w-40" />
        <Skeleton className="mt-2 h-10 w-3/4" />
        <TextLine size="base" className="mt-3 w-full" />
        <Skeleton className="mt-5 h-12 w-52 rounded-xl" />
      </div>
      <div className="umbra-paper bg-card min-h-72 rounded-3xl p-5 sm:p-7">
        <TextLine size="h2" className="mb-4 w-40" />
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex items-center gap-4 py-2.5">
            <Skeleton className="aspect-[2/3] w-11 shrink-0 rounded-md" />
            <TextLine size="base" className="w-1/2" />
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
      <TextLine size="h2" className="mb-4 w-64" />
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
              <Skeleton className="mt-1 h-12 w-12 lg:h-15" />
            </div>
            <Skeleton className="aspect-[2/3] w-20 rounded-lg lg:w-full lg:max-w-40" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A title before the provider has answered: the name, the one thing to do and
 * the story, at the foot of the night room as the title view draws them.
 */
export function TitleSkeleton() {
  return (
    <div>
      <Skeleton className="h-[calc(var(--title-size-1)*var(--title-line-1))] w-4/5 max-w-2xl rounded-lg" />
      <TextLine size="base" className="mt-4 w-64" />
      <Skeleton className="mt-6 h-13 w-full rounded-xl sm:w-64" />
      <div className="mt-7 max-w-[62ch]">
        <TextLine size="base" className="w-full" />
        <TextLine size="base" className="w-full" />
        <TextLine size="base" className="w-3/4" />
      </div>
    </div>
  );
}
