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
