/**
 * What the desk does with the episodes the tracker raised.
 *
 * An episode aired and missing can already be on the desk under another name:
 * a series somebody asked for, or a season somebody asked for the rest of. One
 * errand is one row, so those episodes are read on the row a member is waiting
 * on, and only the ones nobody asked about get a row of their own.
 */

type Season = {
  providerId: string;
  seasonNumber: number;
  episodes: readonly { number: number }[];
};

export function foldSeasons<S extends Season>(
  seasons: readonly S[],
  /** The series accepted and still to add, by provider id. */
  requested: ReadonlySet<string>,
  /** The seasons asked for, the whole series when there is no number. */
  asked: readonly { providerId: string; seasonNumber: number | null }[],
): { byRequest: Map<string, S[]>; rest: S[] } {
  const byRequest = new Map<string, S[]>();
  const rest: S[] = [];
  for (const season of seasons) {
    if (requested.has(season.providerId)) {
      const held = byRequest.get(season.providerId) ?? [];
      held.push(season);
      byRequest.set(season.providerId, held);
      continue;
    }
    const covered = asked.some(
      (ask) =>
        ask.providerId === season.providerId &&
        (ask.seasonNumber === null || ask.seasonNumber === season.seasonNumber),
    );
    if (!covered) rest.push(season);
  }
  return { byRequest, rest };
}

/** Numbers in order, folded into runs, so a whole season reads as one. */
export function runsOf(numbers: readonly number[]): [number, number][] {
  const runs: [number, number][] = [];
  for (const number of numbers) {
    const last = runs.at(-1);
    if (last && number <= last[1] + 1) last[1] = number;
    else runs.push([number, number]);
  }
  return runs;
}

/** How many episodes a season lists, and how many of them are not here. */
export type SeasonLength = {
  seasonNumber: number;
  listed: number;
  missing: number;
};

/**
 * How many episodes answering an ask would bring in, or null when nothing on
 * this side can say. What was measured in files wins; the tracker's calendar
 * answers otherwise, for the season pointed at or for the whole series.
 */
export function askedEpisodes(
  ask: { seasonNumber: number | null; episodeNumber: number | null },
  measured: number | undefined,
  seasons: readonly SeasonLength[] | undefined,
): number | null {
  if (ask.episodeNumber !== null) return 1;
  if (measured) return measured;
  return missingEpisodes(
    seasons?.filter(
      ({ seasonNumber }) =>
        ask.seasonNumber === null || seasonNumber === ask.seasonNumber,
    ),
  );
}

/** The episodes of these seasons that are still to fetch, null when unknown. */
export function missingEpisodes(
  seasons: readonly SeasonLength[] | undefined,
): number | null {
  const missing = (seasons ?? []).reduce(
    (total, season) => total + season.missing,
    0,
  );
  return missing > 0 ? missing : null;
}

/** What so many files would take, null as soon as one side is unknown. */
export function weighs(
  unitBytes: number | null,
  count: number | null,
): number | null {
  if (!unitBytes || unitBytes <= 0 || !count) return null;
  return unitBytes * count;
}

/**
 * An estimate, cut to two figures: "about 25.9 GB" claims a precision that a
 * typical size does not have.
 */
export function estimate(bytes: number): number {
  if (bytes <= 0) return 0;
  const step = 10 ** Math.max(0, Math.floor(Math.log10(bytes)) - 1);
  return Math.round(bytes / step) * step;
}

/** Past this, the pace says nothing anybody plans for. */
const FILLS_WITHIN_DAYS = 2 * 365;

/** The day the disk is full at its pace, or null when that is not in sight. */
export function fillsOn(
  daysLeft: number | null,
  measuredAt: Date,
): Date | null {
  if (daysLeft === null || daysLeft > FILLS_WITHIN_DAYS) return null;
  return new Date(
    measuredAt.getFullYear(),
    measuredAt.getMonth(),
    measuredAt.getDate() + daysLeft,
  );
}
