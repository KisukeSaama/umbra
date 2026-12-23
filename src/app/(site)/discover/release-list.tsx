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
    <section className="umbra-fade">
      <SectionHeading title={title} />
      <ul className="divide-border/60 border-border/60 divide-y border-t">
        {dated.map((item) => {
          const { day, month } = airDayParts(item.releaseDate!, locale);
          const score = formatPosterScore(
            item.voteAverage,
            item.voteCount,
            locale,
          );
          return (
            <li key={item.providerId} className="flex items-center gap-4 py-3">
              <Link
                href={`/title/${item.kind}/${item.providerId}`}
                className="group focus-visible:ring-ring/50 flex min-w-0 flex-1 items-center gap-4 rounded-lg outline-none focus-visible:ring-3"
              >
                <time
                  dateTime={item.releaseDate!}
                  className="w-12 shrink-0 text-center"
                >
                  <span className="umbra-figure block text-[2rem]">{day}</span>
                  <span className="text-muted-foreground block text-xs">
                    {month}
                  </span>
                </time>
                <Poster
                  src={item.posterUrl}
                  alt={item.title}
                  captioned
                  sizes="4rem"
                  className="w-12 shrink-0 rounded-md sm:w-14"
                />
                <span className="min-w-0">
                  <span className="line-clamp-2 text-base leading-snug font-medium group-hover:underline">
                    {item.title}
                  </span>
                  {score ? (
                    <Score
                      value={score}
                      className="text-muted-foreground mt-1 text-xs tabular-nums"
                    />
                  ) : null}
                </span>
              </Link>
              {item.availability === "absent" ? (
                <QuickRequest
                  inRow
                  kind={item.kind}
                  providerId={item.providerId}
                  title={item.title}
                />
              ) : (
                <StateMark availability={item.availability} t={t} />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
