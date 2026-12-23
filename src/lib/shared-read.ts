/**
 * One answer for everybody, kept for a moment.
 *
 * For figures that are the same whoever asks and that only a job moves: the
 * room on the disks, the count of the month. Read once per visitor, they were a
 * third of the queries of the home page.
 *
 * Never for anything a member or the staff has just changed: they must see
 * their own write on the refresh that follows it. A failure is not kept.
 */
export function shared<Result>(
  ttlMs: number,
  read: () => Promise<Result>,
  now: () => number = Date.now,
): () => Promise<Result> {
  let kept: { until: number; answer: Promise<Result> } | null = null;
  return () => {
    if (kept && now() < kept.until) return kept.answer;
    const entry = { until: now() + ttlMs, answer: read() };
    kept = entry;
    entry.answer.catch(() => {
      if (kept === entry) kept = null;
    });
    return entry.answer;
  };
}
