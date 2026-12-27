import "server-only";

import { and, desc, eq, lt, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { jobRuns, jobState } from "@/lib/db/schema";
import { removeDeadTitles } from "@/lib/domain/dead-titles";
import { revokeDepartedMembers } from "@/lib/domain/membership";
import {
  enrichLibraryPosters,
  linkUnmatchedCuts,
  syncLibrary,
} from "@/lib/domain/library";
import { purgeNotifications } from "@/lib/domain/notifications";
import { publishDueRecap } from "@/lib/domain/recap";
import {
  closeReportsSolvedByCalendar,
  closeReportsSolvedByLibrary,
  notifyResolvedReports,
} from "@/lib/domain/reports";
import {
  closeRequestsPresentInLibrary,
  notifyArrivedRequests,
  retireRequestsGoneFromLibrary,
} from "@/lib/domain/requests";
import {
  linkSeriesToLibrary,
  markSeriesSyncAttempted,
  reconcileEpisodes,
  seriesDueForSync,
  syncSeriesEpisodes,
  trackAcceptedSeries,
} from "@/lib/domain/series";
import { recordStorageSnapshot, scanStorageTree } from "@/lib/domain/storage";
import { sweepOrphanUploads } from "@/lib/domain/uploads";
import { accountsForTaste, refreshTasteProfile } from "@/lib/domain/taste";
import {
  StepFailure,
  decodeFailure,
  describeFailure,
  eachInIsolation,
  encodeFailure,
  summariseSeriesFailures,
  type RunFailure,
} from "@/lib/jobs/failure";
import { HISTORY_RUNS } from "@/lib/jobs/history";
import { JOB_NAMES, type JobName } from "@/lib/jobs/names";
import { paceOf } from "@/lib/jobs/pace";
import { oldestArrivalKept } from "@/lib/months";

/**
 * Scheduled work.
 *
 * Every job is idempotent and observable: it records a run, and on success it
 * stamps `job_state.last_success_at`. Nothing depends on being run at a precise
 * moment, so a missed schedule is caught up by the next pass rather than lost
 * (see `docs/architecture.md`).
 */

export type JobOutcome = {
  job: JobName;
  items: number;
  error?: RunFailure;
  /**
   * The step did not run. Either another cycle holds it, or it is not due yet:
   * both are ordinary, and neither is a success to be recorded as one.
   */
  skipped?: true;
};

/**
 * What a long step is doing right now.
 *
 * Written to `job_state.cursor`, which exists for exactly this: a place a job
 * can leave a note about where it is. It is a note, not a record, so it is
 * cleared when the step ends and it is never read for anything but display.
 */
export type JobProgress = {
  /** Whatever the step counts: files, titles, episodes. */
  items: number;
  /** Bytes seen, for the steps that measure. */
  bytes?: number;
  /** Where the step currently is, in words the operator chose. */
  where?: string;
};

/** How often a step is allowed to write down where it is. */
const PROGRESS_EVERY_MS = 1500;

/** How often a running step says it is still there. */
const HEARTBEAT_EVERY_MS = 15_000;

/**
 * A step that has gone quiet this long was interrupted.
 *
 * A process restarted mid-walk leaves a row nothing will ever finish, and that
 * row would block the next attempt forever. How long it has been going is not
 * the same question: a first walk of a large library runs past three quarters
 * of an hour without being in any trouble, and judged on its age it would be
 * declared interrupted while still walking, after which the button would
 * start a second one over it. So the runner stamps
 * `heartbeat_at` for as long as it is on its feet, and what closes a run is
 * silence. Generous against a busy event loop, and still far short of a step.
 */
const STALE_AFTER_MS = 5 * 60_000;

/**
 * The cycle records a run of its own, under a name that is not a step: it
 * holds the steps rather than doing any work, so it has no card on the
 * synchronisation page and no progress to write.
 */
const SYNC_CYCLE = "sync-cycle";

type Report = (progress: JobProgress) => void;

async function runJob(
  job: JobName,
  work: (report: Report) => Promise<number>,
): Promise<JobOutcome> {
  // A row left behind by a restarted process would otherwise hold the step for
  // good, since the insert below is what refuses a second run.
  await closeStaleRuns(job);

  /*
   * The row is the lock.
   *
   * `job_run_single_running_idx` allows one running row per step, so a second
   * cycle laid over the first, by a worker call and a button in the same
   * moment, inserts nothing and is told so here. Asking first and starting
   * after would leave exactly the window this closes.
   */
  const [run] = await db()
    .insert(jobRuns)
    .values({ jobName: job })
    .onConflictDoNothing()
    .returning({ id: jobRuns.id });

  if (!run) return { job, items: 0, skipped: true };

  // Progress is written at most every second and a half, and never awaited by
  // the work itself: a step must not run at the speed of its own reporting.
  let lastWrite = 0;
  const report: Report = (progress) => {
    const now = Date.now();
    if (now - lastWrite < PROGRESS_EVERY_MS) return;
    lastWrite = now;
    void writeProgress(job, progress);
  };

  const stopBeating = beat(run.id, job);

  try {
    const items = await work(report);
    await db()
      .update(jobRuns)
      .set({ status: "success", finishedAt: new Date(), itemsProcessed: items })
      .where(eq(jobRuns.id, run.id));
    await db()
      .insert(jobState)
      .values({ jobName: job, lastSuccessAt: new Date(), cursor: null })
      .onConflictDoUpdate({
        target: jobState.jobName,
        set: { lastSuccessAt: new Date(), cursor: null },
      });

    return { job, items };
  } catch (error) {
    // Bounded by construction rather than cut: an encoded failure sliced at a
    // length would no longer read back.
    const failure = describeFailure(error);
    console.error(`[jobs] ${job} failed`, error);
    await db()
      .update(jobRuns)
      .set({
        status: "failure",
        finishedAt: new Date(),
        error: encodeFailure(failure),
      })
      .where(eq(jobRuns.id, run.id));
    await writeProgress(job, null);

    return { job, items: 0, error: failure };
  } finally {
    stopBeating();
  }
}

/**
 * Says a run is still on its feet, every fifteen seconds, until stopped.
 *
 * Said by every step and by the cycle holding them, whether or not there is
 * anything to report. A run that writes no progress is not a run that has
 * stopped, and this is what tells the two apart. Unreferenced so it can never
 * hold the process open on its own, and failures are swallowed: a missed beat
 * costs at worst a run closed early, a thrown one would cost the work.
 */
function beat(runId: string, label: string): () => void {
  const heartbeat = setInterval(() => {
    void db()
      .update(jobRuns)
      .set({ heartbeatAt: new Date() })
      .where(eq(jobRuns.id, runId))
      .catch((error: unknown) => {
        console.warn(`[jobs] ${label} heartbeat not written`, error);
      });
  }, HEARTBEAT_EVERY_MS);
  heartbeat.unref?.();
  return () => clearInterval(heartbeat);
}

async function writeProgress(job: JobName, progress: JobProgress | null) {
  try {
    await db()
      .insert(jobState)
      .values({ jobName: job, cursor: progress })
      .onConflictDoUpdate({
        target: jobState.jobName,
        set: { cursor: progress },
      });
  } catch (error) {
    // A note about where the work is must never be what stops the work.
    console.warn(`[jobs] ${job} progress not written`, error);
  }
}

/**
 * Is this step running right now, and how far along?
 *
 * What the administration needs in order to say "a measurement is under way"
 * on a page the operator has just come back to, rather than in the button they
 * pressed and then navigated away from.
 */
export async function runningJob(job: JobName): Promise<{
  startedAt: Date;
  progress: JobProgress | null;
} | null> {
  // Closed rather than reported: whatever was doing this is gone.
  await closeStaleRuns(job);

  const [run] = await db()
    .select({ id: jobRuns.id, startedAt: jobRuns.startedAt })
    .from(jobRuns)
    .where(and(eq(jobRuns.jobName, job), eq(jobRuns.status, "running")))
    .orderBy(desc(jobRuns.startedAt))
    .limit(1);
  if (!run) return null;

  const [state] = await db()
    .select({ cursor: jobState.cursor })
    .from(jobState)
    .where(eq(jobState.jobName, job))
    .limit(1);

  return {
    startedAt: run.startedAt,
    progress: (state?.cursor as JobProgress | null) ?? null,
  };
}

/**
 * Closes runs of one step that have gone quiet.
 *
 * A process that died mid-walk leaves a row nothing will ever finish. Since the
 * database is what refuses a second run of a step, that row would block the
 * next attempt for good, so it is closed on the way past rather than by a
 * sweeper nobody runs.
 *
 * Read on the last beat rather than on the start, so a long step is left alone
 * for as long as it keeps saying it is there. The cycle beats on its own row
 * as well, from the runner that holds it, so a cycle is judged the same way.
 */
async function closeStaleRuns(job: JobName | typeof SYNC_CYCLE) {
  const stale = new Date(Date.now() - STALE_AFTER_MS);
  const closed = await db()
    .update(jobRuns)
    .set({
      status: "failure",
      finishedAt: new Date(),
      error: encodeFailure({ key: "admin.jobs.failure.interrupted" }),
    })
    .where(
      and(
        eq(jobRuns.jobName, job),
        eq(jobRuns.status, "running"),
        lt(jobRuns.heartbeatAt, stale),
      ),
    )
    .returning({ id: jobRuns.id });

  if (closed.length > 0 && job !== SYNC_CYCLE) await writeProgress(job, null);
}

/**
 * The disk walk, on demand.
 *
 * Same bookkeeping as the scheduled pass, because it is the same work: it
 * records a run, so a page loaded from anywhere can see that a measurement is
 * under way, and so pressing the button twice cannot start two walks.
 */
export async function runStorageScan(): Promise<JobOutcome> {
  return runJob("storage-scan", async (report) => {
    await recordStorageSnapshot();
    return STEPS["storage-scan"](report);
  });
}

/** A disk walk is worth doing four times a day, not forty-eight. */
const SCAN_INTERVAL_HOURS = 6;

/**
 * Has enough time passed since this job last succeeded?
 *
 * The question is asked of the clock rather than of a schedule, so a step that
 * was skipped for two days runs on the next pass instead of waiting for a slot
 * that was missed.
 */
async function due(job: JobName, hours: number): Promise<boolean> {
  const [state] = await db()
    .select({ lastSuccessAt: jobState.lastSuccessAt })
    .from(jobState)
    .where(eq(jobState.jobName, job))
    .limit(1);
  if (!state?.lastSuccessAt) return true;
  return Date.now() - state.lastSuccessAt.getTime() >= hours * 3_600_000;
}

/**
 * Starts a cycle, as a run of its own.
 *
 * Each step records a run, but a page reading only those sees nothing between
 * two steps, nor in the moment after the button is pressed and before the first
 * step has begun, and concludes the cycle is over. So the cycle holds a row
 * too, written before anyone is told it started. That row is also the lock:
 * `job_run_single_running_idx` allows one running cycle, so the button and the
 * worker cannot lay two over each other.
 *
 * Null when a cycle is already under way. Otherwise the row exists by the time
 * this resolves, and `finished` settles once the last step has.
 *
 * Given a step, it runs that one alone, and still holds the cycle's row while
 * it does: the steps read what the ones before them wrote, so one of them
 * halfway through under a whole cycle is the overlap the row exists to refuse.
 */
export async function startSyncCycle(only?: JobName): Promise<{
  finished: Promise<JobOutcome[]>;
} | null> {
  await closeStaleRuns(SYNC_CYCLE);
  // The disk walk can be under way without a cycle, from the storage page.
  if (only && (await runningJob(only))) return null;

  const [run] = await db()
    .insert(jobRuns)
    .values({ jobName: SYNC_CYCLE })
    .onConflictDoNothing()
    .returning({ id: jobRuns.id });
  if (!run) return null;

  return { finished: finishCycle(run.id, only) };
}

/** One full cycle, awaited: what the scheduled route runs. */
export async function runSyncCycle(): Promise<JobOutcome[] | null> {
  const cycle = await startSyncCycle();
  return cycle ? cycle.finished : null;
}

/**
 * Runs the steps and closes the cycle's row.
 *
 * A step that fails says so on its own row and the cycle goes on; the cycle
 * itself only fails when something outside any step throws.
 */
async function finishCycle(
  runId: string,
  only?: JobName,
): Promise<JobOutcome[]> {
  // The steps beat on their own rows; this is the cycle's, which also covers
  // the moments between two steps.
  const stopBeating = beat(runId, SYNC_CYCLE);
  try {
    const outcomes = only
      ? [await runJob(only, STEPS[only])]
      : await runSteps();
    await db()
      .update(jobRuns)
      .set({
        status: "success",
        finishedAt: new Date(),
        itemsProcessed: outcomes.filter((outcome) => !outcome.skipped).length,
      })
      .where(eq(jobRuns.id, runId));
    return outcomes;
  } catch (error) {
    await db()
      .update(jobRuns)
      .set({
        status: "failure",
        finishedAt: new Date(),
        error: encodeFailure(describeFailure(error)),
      })
      .where(eq(jobRuns.id, runId));
    throw error;
  } finally {
    stopBeating();
  }
}

/**
 * What each step does, keyed so that one can be run on its own.
 *
 * The keys are a record, but the order is `JOB_NAMES`, which is the order they
 * depend on each other in.
 */
const STEPS: Record<JobName, (report: Report) => Promise<number>> = {
  "library-sync": async () => {
    const { items, episodes } = await syncLibrary();
    // Before anything reads presence: a re-cut the media server matched to
    // nothing is not on the server as far as every rule below is concerned.
    await linkUnmatchedCuts();
    await linkSeriesToLibrary();
    await closeRequestsPresentInLibrary();
    // A title deleted since it arrived frees itself for the next ask.
    await retireRequestsGoneFromLibrary();
    await notifyArrivedRequests();
    // A missing episode is answered by the index, so this is the pass that
    // can watch it arrive.
    await closeReportsSolvedByLibrary();
    /*
     * Posters, genres and scores come last and cannot fail the step.
     *
     * What this step stamps is the moment the index and the server agreed,
     * which is what decides how long an answered ask speaks for the index
     * (see `@/lib/domain/settled`). A poster that did not arrive has no
     * business holding that stamp back, and holding it back is what would
     * make an ask trusted for as long as the provider stayed unreachable.
     */
    try {
      await enrichLibraryPosters();
    } catch (error) {
      console.warn("[jobs] library-sync enrichment skipped", error);
    }
    return items + episodes;
  },

  "series-sync": async () => {
    // Accepting a series is what starts its tracking, and that call can fail
    // while the decision stands. This is where those catch up.
    await trackAcceptedSeries();

    /*
     * One series the provider no longer answers for must not hold back the
     * others, so its failure is its own: the attempt is stamped, which sends
     * it to the back of the queue for half a day, and the loop goes on. The
     * step still fails, naming it, because only an administrator can decide
     * what becomes of a series that is gone.
     *
     * A failure of the whole service is not one series' and is not caught
     * here: a 429, a gateway refusal, a provider down or out of reach ends
     * the loop and fails the step, and no series is stamped for it.
     */
    const due = await seriesDueForSync();
    const { done, refused } = await eachInIsolation(
      due,
      (series) => syncSeriesEpisodes(series.id, series.providerId),
      async (series, error) => {
        console.warn(
          `[jobs] series-sync skipped providerId=${series.providerId}`,
          error,
        );
        await markSeriesSyncAttempted(series.id);
      },
    );
    if (refused.length > 0)
      throw new StepFailure(summariseSeriesFailures(refused, due.length));
    return done;
  },

  "episode-reconcile": async () => {
    const result = await reconcileEpisodes();
    // Season and series reports read the calendar, so they can only settle
    // once reconciliation has just refreshed it.
    await closeReportsSolvedByCalendar();
    await notifyResolvedReports();
    return result.tasksOpened;
  },

  "storage-snapshot": async () => {
    const snapshot = await recordStorageSnapshot();
    return snapshot ? 1 : 0;
  },

  // What fills the disk.
  "storage-scan": async (report) => {
    const tree = await scanStorageTree(report);
    return tree?.fileCount ?? 0;
  },

  /*
   * Rebuilt from a rolling window on every run rather than accumulated. One
   * account failing does not stop the others: a profile is a nicety, not a
   * record.
   */
  "taste-profile": async () => {
    const people = await accountsForTaste();
    let refreshed = 0;
    for (const person of people) {
      try {
        await refreshTasteProfile(person);
        refreshed += 1;
      } catch (error) {
        console.warn("[jobs] taste profile skipped", error);
      }
    }
    return refreshed;
  },

  /*
   * Access follows the server, and this is the pass that says so between two
   * sign-ins. Its own step, because it reaches plex.tv and must be able to fail
   * on its own: a gateway that is down has nothing to do with the deletions
   * below, and must not stop them.
   */
  "membership-sweep": async () => revokeDepartedMembers(),

  // Once a month, and nothing the rest of the time. After the library, whose
  // arrivals it counts.
  "monthly-recap": async () => publishDueRecap(),

  // Titles the provider has dropped or merged into another. Its own step for
  // the same reason: it reaches the provider, and the clean-up below does not.
  "dead-titles": async () => removeDeadTitles(),

  /*
   * Everything that grows without bound, and nothing else. It has its own step
   * so a failed deletion shows up as a failed deletion, instead of hiding
   * inside a run that was about something entirely different.
   */
  housekeeping: async () => {
    let removed = await purgeNotifications();
    removed += await purgeExpired();
    // The visuals no note names any more: a note deleted, a picture
    // replaced, or one dropped in the composer and never saved.
    removed += await sweepOrphanUploads();
    return removed;
  },
};

/**
 * Every step, in dependency order.
 *
 * A failing step does not stop the others: a metadata provider being down must
 * not prevent the storage snapshot from being recorded.
 */
async function runSteps(): Promise<JobOutcome[]> {
  const outcomes: JobOutcome[] = [];
  for (const job of JOB_NAMES) {
    /*
     * Walking the volumes costs minutes, and the answer moves by the day rather
     * than by the half hour, so the step is due on a clock of its own. It is a
     * date compared against now like everything else here: a week of downtime
     * costs one late walk, not seven.
     *
     * The question is asked out here rather than inside the step, and this is
     * not a matter of taste: a step that returns without working returns a
     * success, a success stamps `last_success_at`, and a stamp refreshed every
     * half hour means the six hours never elapse. The walk then happened once
     * and never again.
     */
    if (job === "storage-scan" && !(await due(job, SCAN_INTERVAL_HOURS))) {
      outcomes.push({ job, items: 0, skipped: true });
      continue;
    }
    outcomes.push(await runJob(job, STEPS[job]));
  }
  return outcomes;
}

/**
 * Rows nothing else ever deletes.
 *
 * Sessions and pins expire but nothing else sweeps them, and the run history
 * would grow forever. Bounded by date rather than by a cursor, so a long backlog drains
 * over successive runs and a missed schedule costs nothing.
 */
async function purgeExpired(): Promise<number> {
  const statements = [
    sql`DELETE FROM session WHERE expires_at < now()`,
    sql`DELETE FROM auth_pin WHERE expires_at < now() OR consumed_at IS NOT NULL`,
    sql`DELETE FROM job_run WHERE started_at < now() - interval '30 days'`,
    // Only the last 30 days are ever counted; the margin covers a late clock.
    sql`DELETE FROM library_arrival WHERE added_at < ${oldestArrivalKept().toISOString()}::timestamptz`,
    /*
     * Disk maps are large and only the latest is ever read. A week of them is
     * kept so a scan that went wrong can be compared against the one before,
     * and the newest is never swept whatever its age: a server that was down
     * for a month must still have a map to draw when it comes back.
     */
    sql`DELETE FROM storage_tree_snapshot
        WHERE scanned_at < now() - interval '7 days'
          AND id <> (SELECT id FROM storage_tree_snapshot ORDER BY scanned_at DESC LIMIT 1)`,
  ];

  let removed = 0;
  for (const statement of statements) {
    const result = await db().execute(statement);
    removed += result.count ?? 0;
  }
  return removed;
}

export type JobRun = {
  status: "running" | "success" | "failure";
  startedAt: Date;
  finishedAt: Date | null;
  /** What it went through: titles, episodes, files, rows deleted. */
  items: number;
  /** Why it failed, as a key the page words and its detail. */
  error: RunFailure | null;
};

export type JobStatusRow = {
  jobName: JobName;
  running: boolean;
  /** Where the step is, while it is still running. Null the rest of the time. */
  progress: JobProgress | null;
  /** The last run that ended, whichever way. */
  last: JobRun | null;
  /** When it started failing. Null when its last run went well. */
  failingSince: Date | null;
  /** The last runs, newest first, the one under way included. */
  runs: JobRun[];
};

export type SyncStatus = {
  /** In the order they run. */
  steps: JobStatusRow[];
  /** The cycle on its feet, or the step started alone. */
  cycle: { startedAt: Date } | null;
  /** When the last whole pass ended. */
  lastPassAt: Date | null;
  nextPassAt: Date | null;
  /** Passes were regular and have stopped coming. */
  stalled: boolean;
};

/**
 * What the synchronisation page shows.
 *
 * The last runs of each step, asked for step by step. Reading the last hundred
 * rows and picking through them is not the same thing: a cycle writes one row
 * per step every half hour and the disk walk runs every six, so half the time
 * its line would be empty for a step that had not come round yet.
 *
 * A step run on its own holds the cycle's row too and counts one, so those are
 * left out: a pass is one that went through all of them.
 */
export async function syncStatus(now = new Date()): Promise<SyncStatus> {
  const [states, rows] = await Promise.all([
    db().select().from(jobState),
    db().execute<{
      job_name: string;
      status: JobRun["status"];
      started_at: string | Date;
      finished_at: string | Date | null;
      heartbeat_at: string | Date;
      items_processed: number;
      error: string | null;
      failing_since: string | Date | null;
    }>(sql`
      SELECT r.job_name, r.status, r.started_at, r.finished_at, r.heartbeat_at,
             r.items_processed, r.error, f.failing_since
        FROM unnest(${sql.param([...JOB_NAMES, SYNC_CYCLE])}::text[]) AS n(job_name)
       CROSS JOIN LATERAL (
         SELECT * FROM job_run j
          WHERE j.job_name = n.job_name
            AND NOT (j.job_name = ${SYNC_CYCLE} AND j.status = 'success'
                     AND j.items_processed = 1)
          ORDER BY j.started_at DESC
          LIMIT ${HISTORY_RUNS}
       ) AS r
       CROSS JOIN LATERAL (
         SELECT min(j.started_at) AS failing_since FROM job_run j
          WHERE j.job_name = n.job_name
            AND j.status = 'failure'
            AND j.started_at > coalesce(
                  (SELECT max(s.started_at) FROM job_run s
                    WHERE s.job_name = n.job_name AND s.status = 'success'),
                  '-infinity')
       ) AS f
       ORDER BY r.started_at DESC
    `),
  ]);

  const history = new Map<string, JobRun[]>();
  const failing = new Map<string, Date>();
  for (const row of rows) {
    // Gone quiet: whatever was doing this was interrupted. The next cycle
    // closes the row, the page says so already.
    const lost =
      row.status === "running" &&
      now.getTime() - new Date(row.heartbeat_at).getTime() > STALE_AFTER_MS;
    const runs = history.get(row.job_name) ?? [];
    runs.push({
      status: lost ? "failure" : row.status,
      startedAt: new Date(row.started_at),
      finishedAt: row.finished_at ? new Date(row.finished_at) : null,
      items: row.items_processed,
      error: lost
        ? { key: "admin.jobs.failure.interrupted" }
        : decodeFailure(row.error),
    });
    history.set(row.job_name, runs);
    const since = row.failing_since ?? (lost ? row.started_at : null);
    if (since) failing.set(row.job_name, new Date(since));
  }

  const steps = JOB_NAMES.map((jobName): JobStatusRow => {
    const runs = history.get(jobName) ?? [];
    const running = runs[0]?.status === "running";
    const state = states.find((row) => row.jobName === jobName);
    return {
      jobName,
      running,
      // The note only means anything while the step is on its feet: a cursor
      // left behind by a run that ended is stale, not progress.
      progress: running
        ? ((state?.cursor as JobProgress | null | undefined) ?? null)
        : null,
      last: runs.find((run) => run.status !== "running") ?? null,
      failingSince: failing.get(jobName) ?? null,
      runs,
    };
  });

  const cycles = history.get(SYNC_CYCLE) ?? [];
  const passes = cycles.filter((run) => run.status !== "running");
  // The library step runs in every pass, so it stands in for the cycles until
  // there are enough of those to read a rhythm from.
  const library = steps[0].runs.filter((run) => run.status !== "running");
  const beats = passes.length > 3 ? passes : library;
  const pace = paceOf(
    beats.map((run) => run.startedAt),
    now,
  );
  return {
    steps,
    cycle: cycles[0]?.status === "running" ? cycles[0] : null,
    lastPassAt: (passes[0] ?? library[0])?.finishedAt ?? null,
    nextPassAt: pace.nextAt,
    stalled: pace.stalled,
  };
}

/**
 * Each step in two facts, for the line the desk gives the synchronisation: is
 * it on its feet, and when did it last work.
 */
export async function jobStatus(): Promise<
  {
    jobName: JobName;
    lastStatus: JobRun["status"] | null;
    lastSuccessAt: Date | null;
  }[]
> {
  const [states, latest] = await Promise.all([
    db().select().from(jobState),
    db()
      .selectDistinctOn([jobRuns.jobName], {
        jobName: jobRuns.jobName,
        status: jobRuns.status,
      })
      .from(jobRuns)
      .orderBy(jobRuns.jobName, desc(jobRuns.startedAt)),
  ]);
  return JOB_NAMES.map((jobName) => ({
    jobName,
    lastStatus: latest.find((run) => run.jobName === jobName)?.status ?? null,
    lastSuccessAt:
      states.find((state) => state.jobName === jobName)?.lastSuccessAt ?? null,
  }));
}
