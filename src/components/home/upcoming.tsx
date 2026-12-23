import Link from "next/link";

import { EmptyNote } from "@/components/empty-note";
import { SeriesIcon } from "@/components/icons";
import { Poster } from "@/components/poster";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { UpcomingEpisode } from "@/lib/domain/series";
import { airDayParts, dayKey, formatEpisodeCode } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { posterUrl } from "@/lib/providers/tmdb";
import { cn } from "@/lib/utils";
import { shiftDate } from "@/lib/week";

/**
 * The week of the shows the member is on, in two halves: what airs from today,
 * and what aired in the days before.
 *
 * One list sorted by date opened on last week, so the episode of tonight was
 * the last line of the card. What is ahead comes first, and what has aired
 * reads newest first beside it, with whether it is here. Episodes are grouped
 * by day and then by show, so two episodes of one evening read as one event.
 *
 * When nothing they watch airs this week, the card says so once and shows the
 * server's own calendar instead, so it never reads as the member's list.
 *
 * The wording never promises availability: a date is a broadcast, and the
 * server catching up with it is a separate thing.
 */
export async function UpcomingEpisodes({
  episodes,
  personal,
  className,
}: {
  episodes: UpcomingEpisode[];
  /** The list comes from what the member watches, not the server calendar. */
  personal: boolean;
  className?: string;
}) {
  const { t } = await getI18n();
  const today = dayKey();
  const days = byDay(episodes);
  const halves = [
    {
      title: t("week.next"),
      days: days.filter(({ date }) => date >= today).slice(0, HALF_DAYS),
    },
    {
      title: t("week.aired"),
      days: days
        .filter(({ date }) => date < today)
        .reverse()
        .slice(0, HALF_DAYS),
    },
  ].filter((half) => half.days.length > 0);

  return (
    <Card className={cn("h-full", className)}>
      <CardHeader>
        <CardTitle>{t("section.comingThisWeek")}</CardTitle>
        {!personal && episodes.length > 0 ? (
          <p className="text-muted-foreground text-sm">
            {t("week.calendarNote")}
          </p>
        ) : null}
      </CardHeader>
      <CardContent>
        {halves.length === 0 ? (
          <EmptyNote icon={SeriesIcon}>{t("week.noEpisodes")}</EmptyNote>
        ) : (
          <div
            className={cn(
              "grid grid-cols-1 gap-x-8 gap-y-6",
              halves.length > 1 && "md:grid-cols-2",
            )}
          >
            {halves.map((half) => (
              <section key={half.title}>
                <h3 className="text-muted-foreground mb-3 text-sm">
                  {half.title}
                </h3>
                <ol className="space-y-4">
                  {half.days.map(({ date, shows }) => (
                    <Day key={date} date={date} today={today} shows={shows} />
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Days per half: the height of the posters on their way in the next column. */
const HALF_DAYS = 5;

async function Day({
  date,
  today,
  shows,
}: {
  date: string;
  today: string;
  shows: Show[];
}) {
  const { t, locale } = await getI18n();
  const parts = airDayParts(date, locale);
  const near =
    date === today
      ? t("week.today")
      : date === shiftDate(today, 1)
        ? t("week.tomorrow")
        : null;

  return (
    <li className="flex gap-3">
      {/* The date the way a wall calendar sets it. Today alone takes the lamp:
          a state, not a decoration. */}
      <time
        dateTime={date}
        className={cn(
          "bg-secondary/60 flex w-14 shrink-0 flex-col items-center self-start rounded-lg py-2 leading-none",
          date === today && "text-primary",
        )}
      >
        <span
          className={cn("text-xs", date !== today && "text-muted-foreground")}
        >
          {parts.weekday}
        </span>
        <span className="mt-1 text-xl font-semibold tabular-nums">
          {parts.day}
        </span>
        <span className="sr-only">{parts.month}</span>
      </time>
      <ul className="min-w-0 flex-1 space-y-2">
        {shows.map((show) => (
          <li key={show.providerId}>
            <Link
              href={`/title/tv/${show.providerId}`}
              className="group focus-visible:ring-ring/50 flex items-center gap-3 rounded-md outline-none focus-visible:ring-3"
            >
              <div className="w-9 shrink-0">
                <Poster
                  src={posterUrl(show.posterPath)}
                  alt={show.seriesTitle}
                  captioned
                  sizes="2.25rem"
                  className="rounded-md"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium group-hover:underline">
                  {show.seriesTitle}
                </p>
                <p className="text-muted-foreground truncate text-xs tabular-nums">
                  {near ? `${near} · ` : ""}
                  {show.episodes
                    .map((episode) =>
                      formatEpisodeCode(
                        episode.seasonNumber,
                        episode.episodeNumber,
                      ),
                    )
                    .join(", ")}
                </p>
              </div>
              {/* Scheduled is what every line ahead is, so only a difference
                  gets a chip: here already, or aired and still to add. */}
              {show.status === "scheduled" ? null : (
                <Badge
                  variant={
                    show.status === "available" ? "outline" : "secondary"
                  }
                  className="shrink-0"
                >
                  {t(
                    show.status === "available"
                      ? "week.available"
                      : "week.missing",
                  )}
                </Badge>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </li>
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
function byDay(episodes: UpcomingEpisode[]) {
  const days = new Map<string, Map<string, Show>>();
  for (const episode of episodes) {
    if (!episode.airDate) continue;
    const shows = days.get(episode.airDate) ?? new Map<string, Show>();
    const show = shows.get(episode.providerId);
    if (show) {
      show.episodes.push(episode);
      // Late outranks everything on the day: that is the one worth a pill.
      if (episode.status === "aired_missing") show.status = "aired_missing";
    } else {
      shows.set(episode.providerId, {
        providerId: episode.providerId,
        seriesTitle: episode.seriesTitle,
        posterPath: episode.posterPath,
        status: episode.status,
        episodes: [episode],
      });
    }
    days.set(episode.airDate, shows);
  }
  return [...days].map(([date, shows]) => ({
    date,
    shows: [...shows.values()],
  }));
}
