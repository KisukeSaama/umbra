import { Rail } from "@/components/rail";
import { SectionHeading } from "@/components/section";
import { TitleCard } from "@/components/title-card";
import type { CatalogResult } from "@/lib/domain/catalog";
import { cn } from "@/lib/utils";

/** A ranking stops being one when nobody can say what stood eleventh. */
const PLACES = 10;

/**
 * What everybody is watching this week, in order.
 *
 * The place is drawn as tall as the poster allows, because the order is what
 * this run has that the others do not, and the first one leads it: larger, its
 * number in the collar's colour. The provider lists it that way already;
 * nothing is counted here, and nothing about the members of the server.
 */
export function Ranking({
  title,
  items,
}: {
  title: string;
  items: CatalogResult[];
}) {
  if (items.length === 0) return null;

  return (
    <section className="umbra-fade">
      <SectionHeading title={title} />
      <Rail name={title}>
        {items.slice(0, PLACES).map((item, index) => {
          const first = index === 0;
          return (
            <div
              key={`${item.kind}:${item.providerId}`}
              className="flex shrink-0 snap-start items-end self-end sm:pr-4"
            >
              {/* The card under it has two lines of words: the number stands on
                  the foot of the poster, over their height. */}
              <span
                className={cn(
                  "umbra-figure mr-1 mb-[calc(3.35rem-0.13em)] text-right sm:mr-2",
                  first
                    ? "text-primary text-[13rem] sm:text-[21rem]"
                    : "text-[8rem] tracking-[-0.06em] sm:text-[12rem]",
                )}
              >
                {index + 1}
              </span>
              <div
                className={cn(
                  "relative",
                  first ? "w-48 sm:w-72" : "w-32 sm:w-44",
                )}
              >
                <TitleCard
                  kind={item.kind}
                  providerId={item.providerId}
                  title={item.title}
                  year={item.year}
                  posterUrl={item.posterUrl}
                  voteAverage={item.voteAverage}
                  voteCount={item.voteCount}
                  availability={item.availability}
                  sizes={first ? "(min-width: 640px) 18rem, 12rem" : undefined}
                />
              </div>
            </div>
          );
        })}
      </Rail>
    </section>
  );
}
