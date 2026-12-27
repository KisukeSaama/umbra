/**
 * The steps of a cycle, in the order they run.
 *
 * Apart from the runner, so naming a step does not load everything it does.
 */
export const JOB_NAMES = [
  "library-sync",
  "series-sync",
  "episode-reconcile",
  "storage-snapshot",
  "storage-scan",
  "taste-profile",
  "membership-sweep",
  "monthly-recap",
  "dead-titles",
  "housekeeping",
] as const;
export type JobName = (typeof JOB_NAMES)[number];
