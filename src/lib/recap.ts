import { monthsBack, monthStart } from "@/lib/months";

/**
 * The look back at a month: its shape, and the rules that decide when there is
 * one. Pure, so both the pages and the tests read them without a database. See
 * `docs/adr/0023-a-monthly-look-back.md`.
 */

export type RecapTitle = {
  kind: "movie" | "tv";
  providerId: string;
  title: string;
  posterUrl: string;
};

/**
 * What is kept of a month once it is over.
 *
 * Written once, since the rows behind it are swept. Every figure is about the
 * server or about everyone together: nothing in here says who.
 */
export type RecapFigures = {
  /** The latest arrivals, newest first, as many as one row holds. */
  titles: RecapTitle[];
  /** The pictures it opens on, the best known title first. */
  cover: string[];
  /** Films and shows that arrived, all of them. */
  arrivals: number;
  episodes: number;
  /** Requests whose title reached the server in the month. */
  granted: number;
  /** What the most people watched, when enough of them did. */
  together:
    | (RecapTitle & {
        viewers: number;
        backdropPath: string | null;
        /** The key of its trailer on YouTube. */
        trailer: string | null;
      })
    | null;
  /** What members chose in the question of the look back before this one. */
  chosen: string[];
  /** What this month has to tell that the others do not. */
  highlights: Highlight[];
};

/** The provider's genre for horror. It only exists for films. */
const HORROR = 27;
/** What a horror film takes to be one everybody knows. */
const HORROR_HIT = { score: 7, votes: 5000 };

/**
 * Whether a title belongs in something everyone is sent.
 *
 * The server holds a lot of horror, bad films included, because its owner is
 * fond of it and most members are not. Only the great ones are looked back at;
 * the others are still in the library, the search and the journal.
 */
export function isForEveryone(title: {
  kind: string;
  genreIds: number[] | null;
  voteAverage: number | null;
  voteCount: number | null;
}): boolean {
  if (title.kind !== "movie" || !title.genreIds?.includes(HORROR)) return true;
  return (
    (title.voteAverage ?? 0) >= HORROR_HIT.score &&
    (title.voteCount ?? 0) >= HORROR_HIT.votes
  );
}

/** How many pictures the strip is cut from, and the fewest that make one. */
const COVER = 4;
const MIN_COVER = 3;

/**
 * The titles a month is announced with. The one most people have voted on goes
 * first: whoever sees it from afar has to recognise something. The title that
 * has the next scene to itself stays out, or its picture would come twice in a
 * row, unless too few are left without it.
 */
export function coverOf(arrivals: Arrival[], together?: string): Arrival[] {
  const others = arrivals.filter((one) => titleKey(one) !== together);
  return [...(others.length >= MIN_COVER ? others : arrivals)]
    .sort((a, b) => (b.voteCount ?? 0) - (a.voteCount ?? 0))
    .slice(0, COVER);
}

/** How many arrivals the page shows. */
export const TITLES_SHOWN = 10;

/** Fewer arrivals than this is a quiet month, and a quiet month says nothing. */
export const MIN_ARRIVALS = 4;

/**
 * Fewer people than this and the figure points at somebody: on a server where
 * everyone knows everyone, "two of you watched it" is a name.
 */
export const MIN_VIEWERS = 3;

/** How many titles the question offers, and how few still make one. */
export const CHOICES = 4;
export const MIN_CHOICES = 3;

/** How long the question stays open. */
export const VOTE_DAYS = 10;

/** Nobody is told anything in the middle of the night. */
const FIRST_HOUR = 10;

/**
 * How far into the next month a look back may still go out. Downtime is caught
 * up, but past this the arrivals start being swept and the news is old.
 */
const LAST_DAY = 10;

/** The month to look back at now, or null when it is not the time. */
export function recapDue(now: Date): string | null {
  const [current, previous] = monthsBack(now, 2);
  const opens = monthStart(current);
  opens.setHours(FIRST_HOUR);
  if (now < opens || now.getDate() > LAST_DAY) return null;
  return previous;
}

/** `2026-12`, and nothing that only looks like it. */
export function isMonthKey(raw: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(raw);
}

/**
 * How many people watched each title, from one set of titles per person.
 *
 * It takes the sets and gives back counts, so who watched what goes no further
 * than the caller that read it.
 */
export function countViewers(perPerson: Iterable<Set<string>>) {
  const viewers = new Map<string, number>();
  for (const titles of perPerson)
    for (const title of titles)
      viewers.set(title, (viewers.get(title) ?? 0) + 1);
  return viewers;
}

export const titleKey = (title: { kind: string; providerId: string }) =>
  `${title.kind}:${title.providerId}`;

/**
 * The titles the question offers: arrivals of the month, the most watched
 * first and the most recent among equals, each under a name of its own.
 */
export function choicesOf(
  titles: RecapTitle[],
  viewers: Map<string, number>,
): string[] {
  const names = [...titles]
    .sort(
      (a, b) =>
        (viewers.get(titleKey(b)) ?? 0) - (viewers.get(titleKey(a)) ?? 0),
    )
    .map(({ title }) => title.trim().slice(0, 80));
  const choices = [...new Set(names)].slice(0, CHOICES);
  return choices.length >= MIN_CHOICES ? choices : [];
}

/* ------------------------------------------------- what changes each month -- */

/**
 * The same page twelve times a year stops being opened. What the month itself
 * has to tell comes first (`highlightsOf`), its pictures are its own, and the
 * question asked turns with the calendar.
 */
export const QUESTIONS = ["favourite", "first", "friend", "keep"] as const;

const monthIndex = (key: string) => {
  const [year, month] = key.split("-").map(Number);
  return year * 12 + month;
};

export const questionOf = (month: string) =>
  QUESTIONS[monthIndex(month) % QUESTIONS.length];

export const HIGHLIGHTS = [
  "elder",
  "gem",
  "travel",
  "marathon",
  "hours",
] as const;
export type HighlightKind = (typeof HIGHLIGHTS)[number];

/** One thing a month had that another did not, and the titles that show it. */
export type Highlight = {
  kind: HighlightKind;
  /** A year, a score, a number of languages, minutes, or hours. */
  value: number;
  titles: RecapTitle[];
  /** The picture of the title it is about, when it is about one. */
  backdropPath: string | null;
};

/** An arrival with what the index knows of it. Null is "not looked at yet". */
export type Arrival = RecapTitle & {
  year: number | null;
  runtime: number | null;
  language: string | null;
  voteAverage: number | null;
  voteCount: number | null;
  genreIds: number[] | null;
};

const HIGHLIGHTS_SHOWN = 2;
/** Younger than this, being the oldest of the month is nothing to tell. */
const ELDER_AGE = 25;
const MARATHON_MINUTES = 150;
const GEM_SCORE = 7.3;
/** Enough votes to believe the score, few enough for it to be a find. */
const GEM_VOTES = [50, 2000] as const;
const TRAVEL_LANGUAGES = 4;
const HOURS_FLOOR = 10;
const HOURS_FILMS = 4;

const best = <T>(items: T[], of: (item: T) => number): T | undefined =>
  items.reduce<T | undefined>(
    (kept, item) => (kept === undefined || of(item) > of(kept) ? item : kept),
    undefined,
  );

function candidate(
  kind: HighlightKind,
  month: string,
  arrivals: Arrival[],
): { value: number; titles: Arrival[] } | null {
  const films = arrivals.filter((one) => one.kind === "movie");
  switch (kind) {
    case "elder": {
      const limit = Number(month.slice(0, 4)) - ELDER_AGE;
      const old = arrivals.filter((one) => one.year && one.year <= limit);
      const elder = best(old, (one) => -one.year!);
      return elder ? { value: elder.year!, titles: [elder] } : null;
    }
    case "marathon": {
      const longest = best(films, (one) => one.runtime ?? 0);
      return longest && (longest.runtime ?? 0) >= MARATHON_MINUTES
        ? { value: longest.runtime!, titles: [longest] }
        : null;
    }
    case "gem": {
      const finds = arrivals.filter(
        ({ voteAverage, voteCount }) =>
          (voteAverage ?? 0) >= GEM_SCORE &&
          (voteCount ?? 0) >= GEM_VOTES[0] &&
          (voteCount ?? 0) <= GEM_VOTES[1],
      );
      const gem = best(finds, (one) => one.voteAverage!);
      return gem ? { value: gem.voteAverage!, titles: [gem] } : null;
    }
    case "travel": {
      const perLanguage = new Map<string, Arrival>();
      for (const one of arrivals)
        if (one.language && !perLanguage.has(one.language))
          perLanguage.set(one.language, one);
      return perLanguage.size >= TRAVEL_LANGUAGES
        ? {
            value: perLanguage.size,
            titles: [...perLanguage.values()].slice(0, 4),
          }
        : null;
    }
    case "hours": {
      const timed = films.filter((one) => one.runtime);
      const minutes = timed.reduce((sum, one) => sum + one.runtime!, 0);
      const hours = Math.floor(minutes / 60);
      return hours >= HOURS_FLOOR && timed.length >= HOURS_FILMS
        ? { value: hours, titles: timed.slice(0, 4) }
        : null;
    }
  }
}

/**
 * What this month is told with: at most two scenes, starting somewhere else in
 * the list every month, those of the month before only when nothing else fits,
 * and never two scenes about one title.
 */
export function highlightsOf(
  month: string,
  arrivals: Arrival[],
  before: HighlightKind[] = [],
  /** Titles that already have a scene, as `titleKey` writes them. */
  taken: string[] = [],
): Highlight[] {
  const start = monthIndex(month) % HIGHLIGHTS.length;
  const turn = [...HIGHLIGHTS.slice(start), ...HIGHLIGHTS.slice(0, start)];
  const order = [
    ...turn.filter((kind) => !before.includes(kind)),
    ...turn.filter((kind) => before.includes(kind)),
  ];

  const told = new Set(taken);
  const shown: Highlight[] = [];
  for (const kind of order) {
    if (shown.length === HIGHLIGHTS_SHOWN) break;
    // Several titles together make a point none of them makes alone.
    const alone = kind !== "travel" && kind !== "hours";
    const found = candidate(
      kind,
      month,
      alone ? arrivals.filter((one) => !told.has(titleKey(one))) : arrivals,
    );
    if (!found) continue;
    if (alone) told.add(titleKey(found.titles[0]));
    shown.push({
      kind,
      value: found.value,
      backdropPath: null,
      titles: found.titles.map(({ kind, providerId, title, posterUrl }) => ({
        kind,
        providerId,
        title,
        posterUrl,
      })),
    });
  }
  return shown;
}

/**
 * Which scene gets the black and the whole width, and which one stays quiet on
 * the paper. The two never follow each other: the page breathes between them.
 */
export function stagingOf(highlights: Highlight[]): {
  quiet: Highlight | null;
  loud: Highlight | null;
} {
  const loud =
    highlights.findLast((one) => one.backdropPath) ?? highlights.at(-1) ?? null;
  return { loud, quiet: highlights.find((one) => one !== loud) ?? null };
}
