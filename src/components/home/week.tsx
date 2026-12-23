import Link from "next/link";

import { Poster } from "@/components/poster";
import { SectionHeading } from "@/components/section";
import type { UpcomingEpisode } from "@/lib/domain/series";
import { airDayParts, dayKey, formatEpisodeCode } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { posterUrl } from "@/lib/providers/tmdb";
import { cn } from "@/lib/utils";
import { shiftDate, WEEK_DAYS } from "@/lib/week";

/**
 * The seven days ahead, drawn as seven days.
 *
 * On a desk it is the page of a planner: a column a day, today lit, and the
 * empty days kept because an empty Thursday is what makes Friday readable. On a
 * phone the same list turns into an agenda and the empty days go.
 *
 * What aired in the days before is not part of the week ahead. What is here is
 * something to catch up on; what is not is said once, by the name of its row.
 *
 * The heading says whose week it is: the member's own shows, or the server's
 * calendar when nothing they watch airs. The wording never promises
 * availability: a date is a broadcast, and the server catching up with it is a
 * separate thing.
 */
export async function Week({
  episodes,
  personal,
}: {
  episodes: UpcomingEpisode[];
  /** The list comes from what the member watches, not the server calendar. */
  personal: boolean;
}) {
  const { t, locale } = await getI18n();
  const today = dayKey();
  const byDate = byDay(episodes);
  const days = Array.from({ length: WEEK_DAYS }, (_, index) => {
    const date = shiftDate(today, index);
    return { date, shows: byDate.get(date) ?? [] };
  });
  // Newest first: the episode of last night before the one of last Thursday.
  const past = [...byDate]
    .filter(([date]) => date < today)
    .reverse()
    .flatMap(([date, shows]) => shows.map((show) => ({ ...show, date })));
  const runs = [
    {
      title: t("week.catchUp"),
      shows: past.filter((show) => show.status === "available"),
    },
    {
      title: t("week.aired"),
      shows: past.filter((show) => show.status !== "available"),
    },
  ].filter((run) => run.shows.length > 0);
  const ahead = days.some((day) => day.shows.length > 0);
  if (!ahead && runs.length === 0) return null;

  return (
    <section className="umbra-fade">
      <SectionHeading title={t(personal ? "week.mine" : "week.calendar")} />

      {ahead ? (
        <ol className="umbra-hairline lg:grid lg:grid-cols-7 lg:border-t">
          {days.map(({ date, shows }, index) => {
            const parts = airDayParts(date, locale);
            const now = index === 0;
            return (
              <li
                key={date}
                className={cn(
                  "umbra-hairline gap-5 border-t py-5 lg:block lg:min-h-64 lg:border-t-0 lg:pt-4 lg:pb-2",
                  shows.length === 0 ? "hidden" : "flex",
                  index > 0 && "lg:border-l lg:pl-4",
                  index < WEEK_DAYS - 1 && "lg:pr-4",
                )}
              >
                <time
                  dateTime={date}
                  className={cn(
                    "block w-20 shrink-0 lg:mb-5 lg:w-auto",
                    now
                      ? "text-primary"
                      : shows.length === 0 && "text-muted-foreground",
                  )}
                >
                  <span className="block text-sm first-letter:uppercase">
                    {now ? t("week.today") : parts.weekday}
                  </span>
                  <span className="umbra-figure mt-1 block text-4xl lg:text-[2.75rem]">
                    {parts.day}
                  </span>
                  <span className="sr-only">{parts.month}</span>
                </time>
                <ul className="min-w-0 flex-1 space-y-4">
                  {shows.map((show, rank) => (
                    <li key={show.providerId}>
                      <DayShow show={show} lead={rank === 0} />
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-muted-foreground text-base">
          {t("week.noEpisodes")}
        </p>
      )}

      {runs.length > 0 ? (
        <div className="umbra-hairline mt-2 space-y-6 border-t pt-6 lg:mt-6">
          {runs.map((run) => (
            <div key={run.title} className="lg:flex lg:items-center lg:gap-10">
              <h3 className="mb-4 text-base font-semibold lg:mb-0 lg:w-32 lg:shrink-0">
                {run.title}
              </h3>
              <ul className="grid flex-1 grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3 lg:flex lg:flex-wrap lg:gap-x-10">
                {run.shows.map((show) => (
                  <li key={`${show.date}:${show.providerId}`}>
                    <ShowRow show={show} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** The first show of a day has its poster; the others stand under it as rows. */
function DayShow({ show, lead }: { show: Show; lead: boolean }) {
  if (!lead) return <ShowRow show={show} />;
  return (
    <Link
      href={`/title/tv/${show.providerId}`}
      className="group focus-visible:ring-ring/50 flex items-center gap-3 rounded-md outline-none focus-visible:ring-3 lg:block"
    >
      <div className="w-14 shrink-0 lg:w-24 xl:w-28">
        <Poster
          src={posterUrl(show.posterPath)}
          alt={show.seriesTitle}
          captioned
          sizes="(min-width: 1280px) 7rem, (min-width: 1024px) 6rem, 3.5rem"
          className="rounded-md lg:rounded-lg"
        />
      </div>
      <div className="min-w-0 lg:mt-2.5">
        <Caption show={show} />
      </div>
    </Link>
  );
}

function ShowRow({ show }: { show: Show }) {
  return (
    <Link
      href={`/title/tv/${show.providerId}`}
      className="group focus-visible:ring-ring/50 flex items-center gap-3 rounded-md outline-none focus-visible:ring-3"
    >
      <div className="w-10 shrink-0">
        <Poster
          src={posterUrl(show.posterPath)}
          alt={show.seriesTitle}
          captioned
          sizes="2.5rem"
          className="rounded-md"
        />
      </div>
      <div className="min-w-0">
        <Caption show={show} />
      </div>
    </Link>
  );
}

function Caption({ show }: { show: Show }) {
  return (
    <>
      <p className="truncate text-sm font-medium group-hover:underline">
        {show.seriesTitle}
      </p>
      <p className="text-muted-foreground truncate text-xs tabular-nums">
        {show.episodes
          .map((episode) =>
            formatEpisodeCode(episode.seasonNumber, episode.episodeNumber),
          )
          .join(", ")}
      </p>
    </>
  );
}

type Show = {
  providerId: string;
  seriesTitle: string;
  posterPath: string | null;
  status: UpcomingEpisode["status"];
  episodes: UpcomingEpisode[];
};

/**
 * The episodes as days, then shows within a day, both in the order they came:
 * the list is already sorted by air date. An undated episode has no day to sit
 * on, and the queries never return one.
 */
function byDay(episodes: UpcomingEpisode[]): Map<string, Show[]> {
  const days = new Map<string, Show[]>();
  for (const episode of episodes) {
    if (!episode.airDate) continue;
    const shows = days.get(episode.airDate) ?? [];
    days.set(episode.airDate, shows);
    const show = shows.find((one) => one.providerId === episode.providerId);
    if (show) {
      show.episodes.push(episode);
      // One episode late is enough for the evening not to be there to watch.
      if (episode.status === "aired_missing") show.status = "aired_missing";
    } else {
      shows.push({
        providerId: episode.providerId,
        seriesTitle: episode.seriesTitle,
        posterPath: episode.posterPath,
        status: episode.status,
        episodes: [episode],
      });
    }
  }
  return days;
}
