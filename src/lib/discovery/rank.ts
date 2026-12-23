import type { MediaKind } from "@/lib/providers/metadata";

import { genresFor, keywordFor, type Mood } from "@/lib/discovery/moods";

/**
 * Which titles to put forward, once every one of them is allowed.
 *
 * The filters say what may answer; they say nothing about what answers best.
 * Drawing at random among everything that passed made the picker a dice roll: a
 * title a member would have loved stood the same chance as one that merely
 * carried the genre. Here each candidate earns a score from what is known about
 * it, and the draw leans on that score, so two rolls differ and both are good.
 *
 * Pure arithmetic, like `blend`, and unit tested the same way. The weights are
 * the tuning surface.
 */

export type Candidate = {
  genreIds?: number[] | null;
  voteAverage?: number | null;
  voteCount?: number | null;
  year?: number | null;
};

export type RankContext = {
  kind: MediaKind;
  moods: Mood[];
  /** The genres this member leans towards, strongest first. */
  tasteGenres?: number[];
  /** Now, for the pull of recent titles. A parameter so tests stand still. */
  year?: number;
};

const WEIGHTS = {
  /** Close to what they watched: the best evidence there is. */
  affinity: 1.4,
  /** How well it is liked, once the number of votes is taken into account. */
  quality: 1,
  /** How much of the mood it answers. */
  mood: 0.9,
  /** Shares their usual genres. */
  taste: 0.35,
  /** A gentle pull towards the last few years, never a condition. */
  recent: 0.2,
};

/** What a score is pulled towards while few people have voted. */
const PRIOR_SCORE = 6.5;
const PRIOR_VOTES = 400;

/** How far down the personal ranking still counts for something. */
const AFFINITY_DECAY = 0.05;

/** How much two picks of the very same genres cost the second one. */
const SAMENESS = 0.45;

/** How much luck there is in a draw, against scores that run from 0 to 4. */
const LUCK = 0.22;

/** The provider's score, distrusted in proportion to how few votes hold it. */
export function trustedScore(
  voteAverage: number | null | undefined,
  voteCount: number | null | undefined,
): number {
  if (voteAverage == null) return PRIOR_SCORE;
  const votes = voteCount ?? 0;
  return (
    (voteAverage * votes + PRIOR_SCORE * PRIOR_VOTES) / (votes + PRIOR_VOTES)
  );
}

/**
 * How well a title answers the moods, from 0 to 1.
 *
 * Asked for a comedy and a romance, a title that is both comes before a title
 * that is either. And a comedy filed under comedy alone comes before a war
 * drama that also has a joke in it: a mood drowned among other genres counts
 * for less.
 */
export function moodFit(
  genreIds: number[] | null | undefined,
  moods: Mood[],
  kind: MediaKind,
): number {
  // A mood held by a keyword was vouched for by the listing itself: its genres
  // would be a guess.
  const asked = moods.filter(
    (mood) => mood !== "any" && !keywordFor(mood, kind),
  );
  if (asked.length === 0 || !genreIds || genreIds.length === 0) return 0;
  const carried = new Set(genreIds);
  const wanted = new Set(asked.flatMap((mood) => genresFor(mood, kind)));
  const answered = asked.filter((mood) =>
    genresFor(mood, kind).some((id) => carried.has(id)),
  ).length;
  const focus = genreIds.filter((id) => wanted.has(id)).length / carried.size;
  return 0.65 * (answered / asked.length) + 0.35 * focus;
}

export function scoreOf(
  item: Candidate,
  personalRank: number | null,
  { kind, moods, tasteGenres = [], year }: RankContext,
): number {
  const quality = Math.min(
    1,
    Math.max(0, (trustedScore(item.voteAverage, item.voteCount) - 6) / 2.5),
  );
  const taste =
    tasteGenres.length > 0
      ? tasteGenres.filter((id) => item.genreIds?.includes(id)).length /
        tasteGenres.length
      : 0;
  const age = year && item.year ? Math.max(0, year - item.year) : null;

  return (
    WEIGHTS.quality * quality +
    WEIGHTS.mood * moodFit(item.genreIds, moods, kind) +
    WEIGHTS.taste * taste +
    (personalRank === null
      ? 0
      : WEIGHTS.affinity / (1 + personalRank * AFFINITY_DECAY)) +
    (age === null ? 0 : WEIGHTS.recent / (1 + age / 5))
  );
}

/**
 * Draws a handful, the best ones first, no two of them too alike.
 *
 * Each score gets a little luck once, then picks are taken in turn, every one
 * charged for resembling what was already taken: six good answers that are all
 * the same kind of film are one answer.
 */
export function draw<T extends Candidate>(
  scored: { item: T; score: number }[],
  count: number,
  random: () => number = Math.random,
): { item: T; score: number }[] {
  const pool = scored.map(({ item, score }) => ({
    item,
    // Gumbel noise: drawing the largest is a draw in proportion to the score.
    score: score - LUCK * Math.log(-Math.log(clampOpen(random()))),
  }));
  const picked: { item: T; score: number }[] = [];
  while (picked.length < count && pool.length > 0) {
    let best = 0;
    let bestScore = Number.NEGATIVE_INFINITY;
    pool.forEach((entry, index) => {
      const alike = picked.reduce(
        (most, other) =>
          Math.max(most, resemblance(entry.item.genreIds, other.item.genreIds)),
        0,
      );
      const value = entry.score - SAMENESS * alike;
      if (value > bestScore) [best, bestScore] = [index, value];
    });
    picked.push(pool.splice(best, 1)[0]);
  }
  return picked;
}

/** The share of genres two titles have in common, from 0 to 1. */
function resemblance(
  a: number[] | null | undefined,
  b: number[] | null | undefined,
): number {
  if (!a?.length || !b?.length) return 0;
  const shared = a.filter((id) => b.includes(id)).length;
  return shared / new Set([...a, ...b]).size;
}

/** The logarithms need a number strictly between 0 and 1. */
function clampOpen(value: number): number {
  return Math.min(1 - 1e-9, Math.max(1e-9, value));
}
