import Link from "next/link";

import { formatPosterScore } from "@/components/formatting";
import { Poster } from "@/components/poster";
import { QuickRequest } from "@/components/quick-request";
import { Score } from "@/components/score";
import { SectionHeading } from "@/components/section";
import { StateMark } from "@/components/state-pill";
import type { CatalogResult } from "@/lib/domain/catalog";
import { airDayParts } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

const LINES = 6;

/**
 * Films by the day they open, as a listing outside a cinema.
 *
 * A date is what one looks for here, so it leads the line and the poster is
 * only there to recognise the film. Read in order of the calendar, whichever
 * side of today a film falls on: the provider lists the ones just out as well.
 *
 * Where the column is too narrow for the four of them, a phone or the side of
 * a small laptop, what to do about the film stands under its name instead of
 * pushing the page wider. Read from the column, not from the window.
 */
export async function ReleaseList({
  title,
  items,
}: {
  title: string;
  items: CatalogResult[];
}) {
  const { t, locale } = await getI18n();
  const dated = items
    .filter((item) => item.releaseDate)
    .slice(0, LINES)
    .sort((a, b) => (a.releaseDate! < b.releaseDate! ? -1 : 1));
  if (dated.length === 0) return null;

  return (
    <section className="umbra-fade @container min-w-0">
      <SectionHeading title={title} />
      <ul className="space-y-10 @md:space-y-6">
        {dated.map((item) => {
          const { day, month } = airDayParts(item.releaseDate!, locale);
          const score = formatPosterScore(
            item.voteAverage,
            item.voteCount,
            locale,
          );
          return (
            <li
              key={item.providerId}
              className="flex flex-wrap items-center gap-x-4 gap-y-1"
            >
              <Link
                href={`/title/${item.kind}/${item.providerId}`}
                className="group focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-4 rounded-lg outline-none focus-visible:ring-3"
              >
                <time
                  dateTime={item.releaseDate!}
                  className="w-14 shrink-0 sm:w-20"
                >
                  <span className="umbra-figure umbra-figure-2 block">
                    {day}
                  </span>
                  <span className="text-muted-foreground block text-sm">
                    {month}
                  </span>
                </time>
                <Poster
                  src={item.posterUrl}
                  alt={item.title}
                  captioned
                  sizes="5rem"
                  className="w-14 shrink-0 rounded-md sm:w-18"
                />
                <span className="min-w-0">
                  <span className="umbra-heading-3 line-clamp-2 group-hover:underline">
                    {item.title}
                  </span>
                  {score ? (
                    <Score
                      value={score}
                      className="text-muted-foreground mt-1 text-sm tabular-nums"
                    />
                  ) : null}
                </span>
              </Link>
              <div className="basis-full pl-36 sm:pl-46 @md:basis-auto @md:pl-0">
                {item.availability === "absent" ? (
                  <QuickRequest
                    look="row"
                    kind={item.kind}
                    providerId={item.providerId}
                    title={item.title}
                  />
                ) : (
                  <StateMark availability={item.availability} t={t} />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
