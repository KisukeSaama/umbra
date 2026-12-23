import { Rail } from "@/components/rail";
import { SectionHeading } from "@/components/section";
import { TitleCard } from "@/components/title-card";
import type { CatalogResult } from "@/lib/domain/catalog";

/** A ranking stops being one when nobody can say what stood eleventh. */
const PLACES = 10;

/**
 * What everybody is watching this week, in order.
 *
 * The place is drawn as large as the poster is wide, because the order is what
 * this run has that the others do not. The provider lists it that way already;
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
        {items.slice(0, PLACES).map((item, index) => (
          <div
            key={`${item.kind}:${item.providerId}`}
            className="flex shrink-0 snap-start sm:pr-3"
          >
            {/* As tall as the poster, so it stands on the poster's foot. */}
            <div className="flex h-48 shrink-0 items-end sm:h-60">
              <span className="umbra-figure text-muted-foreground -mr-0.5 mb-[-0.1em] text-right text-[6rem] tracking-[-0.08em] sm:text-[8.5rem]">
                {index + 1}
              </span>
            </div>
            <div className="relative w-32 sm:w-40">
              <TitleCard
                kind={item.kind}
                providerId={item.providerId}
                title={item.title}
                year={item.year}
                posterUrl={item.posterUrl}
                voteAverage={item.voteAverage}
                voteCount={item.voteCount}
                availability={item.availability}
              />
            </div>
          </div>
        ))}
      </Rail>
    </section>
  );
}
