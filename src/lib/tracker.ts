import type { Locale } from "@/lib/i18n";

/**
 * How a tracked show is drawn.
 *
 * The tracker page draws a season as a strip of cells rather than as a list of
 * episodes, and what goes in the strip is decided here, away from the page and
 * the database: which season is the one being followed, how a long one is
 * folded, and what is worth searching for.
 */

/**
 * Where one episode stands.
 *
 * `aside` is aired and absent with nobody looking for it any more: dismissed,
 * marked as added and not indexed yet, or a show that is paused. `unread` has
 * aired and nothing has compared it with the server yet, which is where a show
 * tracked a minute ago stands until the next pass.
 */
export type EpisodeMark = "here" | "missing" | "aside" | "unread" | "coming";

export type TrackedEpisode = {
  season: number;
  number: number;
  title: string | null;
  airDate: string | null;
  mark: EpisodeMark;
  /** The open task, for the episodes that are missing. */
  taskId: string | null;
};

export type TrackedSeason = { number: number; episodes: TrackedEpisode[] };

export function markOf(
  status: "scheduled" | "aired_missing" | "available",
  task: "open" | "done" | "dismissed" | null,
  aired: boolean,
): EpisodeMark {
  if (status === "available") return "here";
  if (task === "open") return "missing";
  if (status === "aired_missing") return "aside";
  return aired ? "unread" : "coming";
}

/** Episodes gathered by season, both in order. */
export function seasonsOf(episodes: readonly TrackedEpisode[]) {
  const seasons = new Map<number, TrackedEpisode[]>();
  for (const episode of episodes) {
    const held = seasons.get(episode.season);
    if (held) held.push(episode);
    else seasons.set(episode.season, [episode]);
  }
  return [...seasons]
    .sort(([left], [right]) => left - right)
    .map(([number, held]): TrackedSeason => ({
      number,
      episodes: held.sort((left, right) => left.number - right.number),
    }));
}

/** The next broadcast that has a date. */
export function nextBroadcast(
  seasons: readonly TrackedSeason[],
  day: string,
): TrackedEpisode | null {
  let next: TrackedEpisode | null = null;
  for (const { episodes } of seasons)
    for (const episode of episodes) {
      if (episode.mark !== "coming" || !episode.airDate) continue;
      if (episode.airDate < day) continue;
      if (!next?.airDate || episode.airDate < next.airDate) next = episode;
    }
  return next;
}

/**
 * The season being followed.
 *
 * The one the next broadcast belongs to, so a season on the air is not hidden
 * by the following one the day its dates are announced. Between two seasons,
 * the last one with a date; and the last one of all when nothing has a date.
 */
export function currentSeason(
  seasons: readonly TrackedSeason[],
  day: string,
): TrackedSeason | null {
  const next = nextBroadcast(seasons, day);
  if (next) return seasons.find(({ number }) => number === next.season) ?? null;
  return (
    seasons.findLast(({ episodes }) => episodes.some((one) => one.airDate)) ??
    seasons.at(-1) ??
    null
  );
}

/** The season being followed, and every other one that lacks something. */
export function drawnSeasons(
  seasons: readonly TrackedSeason[],
  day: string,
): TrackedSeason[] {
  const current = currentSeason(seasons, day);
  return seasons.filter(
    (season) =>
      season === current ||
      season.episodes.some(({ mark }) => mark === "missing"),
  );
}

/** One cell: an episode, or several alike in a row folded into one. */
export type StripCell = {
  from: number;
  to: number;
  mark: EpisodeMark;
  episodes: TrackedEpisode[];
};

/** What fits on two lines of the row. */
export const STRIP_MAX = 24;
/** Shorter than this, a run takes no less room folded than drawn. */
const FOLD_FROM = 4;

/**
 * A season as cells.
 *
 * One per episode while they fit. Past that, the runs of episodes that all
 * stand in the same place become one cell, "1-38", which keeps the one missing
 * in the middle of sixty as visible as the one missing out of eight.
 */
export function stripCells(
  episodes: readonly TrackedEpisode[],
  max = STRIP_MAX,
): StripCell[] {
  const alone = (episode: TrackedEpisode): StripCell => ({
    from: episode.number,
    to: episode.number,
    mark: episode.mark,
    episodes: [episode],
  });
  if (episodes.length <= max) return episodes.map(alone);

  const runs: StripCell[] = [];
  for (const episode of episodes) {
    const last = runs.at(-1);
    if (last?.mark === episode.mark && episode.number === last.to + 1) {
      last.to = episode.number;
      last.episodes.push(episode);
    } else runs.push(alone(episode));
  }
  return runs.flatMap((run) =>
    run.episodes.length < FOLD_FROM ? run.episodes.map(alone) : [run],
  );
}

/** One thing to search for: a whole season, or one episode of it. */
export type SearchAim = { season: number; episode: number | null };

/**
 * What to search for, oldest season first.
 *
 * A season that lacks everything is searched as a season, which finds the
 * pack. One still on the air has no pack yet, so its episodes are searched one
 * by one, as are the holes in a season that is otherwise there.
 */
export function searchAims(seasons: readonly TrackedSeason[]): SearchAim[] {
  return seasons.flatMap(({ number, episodes }): SearchAim[] => {
    const missing = episodes.filter(({ mark }) => mark === "missing");
    if (missing.length > 1 && missing.length === episodes.length)
      return [{ season: number, episode: null }];
    return missing.map((one) => ({ season: number, episode: one.number }));
  });
}

/** How the page can be narrowed, in the order it is offered. */
export const TRACKER_FILTERS = [
  "all",
  "behind",
  "airing",
  "ended",
  "paused",
] as const;
export type TrackerFilter = (typeof TRACKER_FILTERS)[number];

export function parseTrackerFilter(value: string | null): TrackerFilter {
  return TRACKER_FILTERS.find((filter) => filter === value) ?? "all";
}

/** The provider statuses of a show that will not go on. */
export const ENDED_STATUSES = ["Ended", "Canceled"] as const;

export type ShowState =
  "airing" | "production" | "announced" | "ended" | "canceled" | "paused";

/**
 * Where a show stands, from what the provider says and whether it is watched.
 *
 * Over comes before paused: the sync stops watching a show the day it ends, so
 * nearly every one of them would otherwise read as paused by somebody.
 */
export function showState(status: string | null, enabled: boolean): ShowState {
  if (status === "Ended") return "ended";
  if (status === "Canceled") return "canceled";
  if (!enabled) return "paused";
  if (status === "Planned" || status === "Pilot") return "announced";
  if (status === "In Production") return "production";
  return "airing";
}

/**
 * When something airs, as it is said: "today", "tomorrow", the day of the week
 * while it is this week's, then the date, with its year once it is far off.
 */
export function broadcastDay(
  airDate: string,
  day: string,
  locale: Locale,
): string {
  const at = new Date(`${airDate}T12:00:00Z`);
  const days = Math.round(
    (at.getTime() - new Date(`${day}T12:00:00Z`).getTime()) / 86_400_000,
  );
  const words =
    days >= 0 && days < 2
      ? new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
          days,
          "day",
        )
      : new Intl.DateTimeFormat(locale, {
          timeZone: "UTC",
          ...(days > 0 && days < 7
            ? { weekday: "long" }
            : {
                day: "numeric",
                month: "short",
                year: days > 300 ? "numeric" : undefined,
              }),
        }).format(at);
  return words.charAt(0).toLocaleUpperCase(locale) + words.slice(1);
}
