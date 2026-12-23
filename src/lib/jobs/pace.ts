/**
 * When the next pass is due, read from the passes there have been.
 *
 * The interval is a setting of the worker, a process of its own, and this one
 * cannot know which value that one was started with. The history does: passes
 * are regular, so the usual gap between two of them is the interval.
 */
export type Pace = {
  /** When the next one should start. Null when the past does not say. */
  nextAt: Date | null;
  /** Passes were regular and have stopped coming. */
  stalled: boolean;
};

/** Fewer gaps than this say nothing about a rhythm. */
const MIN_GAPS = 3;
/** How far from the usual gap a pass may fall and still be on the beat. */
const TOLERANCE = 0.15;
/** How many intervals may go by in silence before it is worth saying. */
const STALLED_AFTER = 2.5;

export function paceOf(starts: readonly Date[], now: Date): Pace {
  const times = starts.map((date) => date.getTime()).sort((a, b) => b - a);
  const gaps = times
    .slice(1)
    .map((time, index) => times[index] - time)
    .sort((a, b) => a - b);
  if (gaps.length < MIN_GAPS) return { nextAt: null, stalled: false };

  // The median, so a pass started by hand or a night of downtime does not
  // move it the way an average would.
  const usual = gaps[Math.floor(gaps.length / 2)];
  if (now.getTime() - times[0] > usual * STALLED_AFTER)
    return { nextAt: null, stalled: true };

  // Counted from the last pass that fell on the beat: one started by hand in
  // between does not push the worker's own back.
  const beat = times.find((time, index) =>
    times
      .slice(index + 1)
      .some((earlier) => Math.abs(time - earlier - usual) <= usual * TOLERANCE),
  );
  const next = beat === undefined ? 0 : beat + usual;
  return {
    nextAt: next > now.getTime() ? new Date(next) : null,
    stalled: false,
  };
}
