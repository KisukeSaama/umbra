import type { Metadata } from "next";

import { ActionButton } from "@/components/admin/action-button";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { formatDuration } from "@/components/admin/duration";
import { AdminArea } from "@/components/admin/area";
import { BIG_BUTTON, PageAction } from "@/components/admin/page-action";
import { Headline } from "@/components/admin/sync/headline";
import { RunTicks } from "@/components/admin/sync/run-ticks";
import { when } from "@/components/admin/sync/when";
import { SpinnerIcon } from "@/components/icons";
import { requireStaffPage } from "@/lib/auth/session";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";
import { getI18n, getTranslator } from "@/lib/i18n/server";
import { syncStatus, type JobProgress, type JobStatusRow } from "@/lib/jobs";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("meta.admin", { section: t("admin.nav.sync") }) };
}

/** A pass takes minutes, and its steps seconds. */
const WORKING_REFRESH_MS = 2500;
/** At rest only the "18 min ago" moves. */
const RESTING_REFRESH_MS = 60_000;

type Words = { t: Translator; locale: Locale; now: Date };

/**
 * Synchronisation.
 *
 * Did it work, when is the next one, what is broken: one sentence answers, the
 * step that fails is open under it, and the others are lines of one table that
 * is read down a column at a time. The sentence stands on black, the one place
 * of the page, and turns red only for a failure.
 *
 * The marks at the end of a line are the runs of that step. Nothing here is an
 * uptime indicator: if this page answered, Umbra is up.
 */
export default async function AdminSyncPage() {
  await requireStaffPage();
  const { t, locale } = await getI18n();
  const now = new Date();
  const status = await syncStatus(now);
  const words = { t, locale, now };

  const cycling = status.cycle !== null;
  const running = status.steps.find((step) => step.running);
  const failing = status.steps.filter((step) => step.failingSince);
  const healthy = status.steps.filter((step) => !step.failingSince);

  return (
    <>
      {/* Left open, or opened again halfway through, the page follows the work
          rather than freezing on the moment it was rendered. */}
      <AutoRefresh
        active
        everyMs={cycling || running ? WORKING_REFRESH_MS : RESTING_REFRESH_MS}
      />

      <AdminArea tone="night">
        <PageAction>
          <ActionButton
            url="/api/admin/jobs/run"
            method="POST"
            size="lg"
            // Trying again what fails comes first, and is the orange one.
            variant={failing.length > 0 ? "secondary" : "default"}
            disabled={cycling}
            className={BIG_BUTTON}
          >
            {cycling ? <SpinnerIcon /> : null}
            {t(cycling ? "admin.jobs.running" : "admin.jobs.runNow")}
          </ActionButton>
        </PageAction>

        <Headline
          status={status}
          progress={running ? progressWords(running.progress, t, locale) : null}
          {...words}
        />

        {failing.length > 0 ? (
          <ul className="divide-border border-border mt-10 divide-y border-t">
            {failing.map((step) => (
              <FailingStep
                key={step.jobName}
                step={step}
                // Alone, its effect is already the sentence above.
                effect={failing.length > 1 || status.stalled}
                blocked={cycling}
                {...words}
              />
            ))}
          </ul>
        ) : null}
      </AdminArea>

      <ul className="divide-border/70 border-border/70 divide-y border-y">
        {healthy.map((step) => (
          <StepLine
            key={step.jobName}
            step={step}
            // Not reached yet by the pass under way.
            waiting={
              running !== undefined &&
              cycling &&
              !step.running &&
              !(step.last && step.last.startedAt >= status.cycle!.startedAt) &&
              status.steps.indexOf(step) > status.steps.indexOf(running)
            }
            {...words}
          />
        ))}
      </ul>
    </>
  );
}

/** One step that works: its name, what it did, when, how long, its past. */
function StepLine({
  step,
  waiting,
  t,
  locale,
  now,
}: Words & { step: JobStatusRow; waiting: boolean }) {
  const { jobName, last, running, progress } = step;
  return (
    <li
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-0.5 py-3.5 transition-opacity duration-300 sm:min-h-14 xl:grid-cols-[14rem_minmax(0,1fr)_7rem_4.5rem_auto]",
        waiting && "opacity-50",
      )}
    >
      <p className="text-base font-medium" title={jobName}>
        {t(`admin.job.${jobName}`)}
      </p>
      <p
        className={cn(
          "text-sm max-xl:row-start-2",
          !running && "text-muted-foreground xl:text-foreground",
        )}
      >
        {running ? (
          <span className="text-primary inline-flex items-center gap-2">
            <SpinnerIcon className="size-4" />
            {progressWords(progress, t, locale) ?? t("admin.jobs.running")}
          </span>
        ) : last ? (
          outcome(step, t, locale)
        ) : (
          t("admin.jobs.never")
        )}
      </p>
      <p className="text-muted-foreground text-right text-sm tabular-nums max-xl:row-start-2">
        {last ? (
          <time
            dateTime={last.startedAt.toISOString()}
            title={formatDateTime(last.startedAt, locale)}
          >
            {when(last.startedAt, t, locale, now)}
          </time>
        ) : null}
      </p>
      <p className="text-muted-foreground text-right text-sm tabular-nums max-xl:hidden">
        {last?.finishedAt ? took(last, t) : null}
      </p>
      <div className="flex justify-end max-xl:col-start-2 max-xl:row-start-1">
        <RunTicks runs={step.runs} t={t} locale={locale} />
      </div>
    </li>
  );
}

/** One that does not: since when, why, and the way to try it again. */
function FailingStep({
  step,
  effect,
  blocked,
  t,
  locale,
}: Words & { step: JobStatusRow; effect: boolean; blocked: boolean }) {
  const { jobName, last, failingSince, running } = step;
  return (
    <li className="grid gap-x-8 gap-y-4 py-6 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[15rem_minmax(0,1fr)_auto]">
      <div className="space-y-1">
        <p className="font-heading text-2xl leading-tight" title={jobName}>
          {t(`admin.job.${jobName}`)}
        </p>
        {failingSince ? (
          <p className="text-muted-foreground text-sm">
            {t("admin.sync.failingSince", {
              when: formatDateTime(failingSince, locale),
            })}
          </p>
        ) : null}
      </div>
      <div className="min-w-0 space-y-1.5 sm:max-lg:row-start-2">
        {effect ? (
          <p className="text-destructive text-base font-medium">
            {t(`admin.job.${jobName}.effect`)}
          </p>
        ) : null}
        {last?.error ? (
          <p className="max-w-[62ch] text-base text-pretty">
            {t(last.error.key, last.error.values)}
          </p>
        ) : null}
        {/* As recorded: it is what matches the logs. */}
        {last?.error?.detail ? (
          <p className="text-muted-foreground font-mono text-xs break-words">
            {last.error.detail}
          </p>
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-4 sm:max-lg:row-span-2 sm:flex-col sm:items-end">
        <RunTicks runs={step.runs} t={t} locale={locale} />
        <ActionButton
          url="/api/admin/jobs/run"
          method="POST"
          body={{ job: jobName }}
          size="lg"
          disabled={blocked || running}
          className={BIG_BUTTON}
        >
          {running ? <SpinnerIcon /> : null}
          {t(running ? "admin.jobs.running" : "admin.sync.retry")}
        </ActionButton>
      </div>
    </li>
  );
}

function took(run: NonNullable<JobStatusRow["last"]>, t: Translator) {
  return formatDuration(run.finishedAt!.getTime() - run.startedAt.getTime(), t);
}

/** What the last run did, in the words of that step. */
function outcome(
  { jobName, last }: JobStatusRow,
  t: Translator,
  locale: Locale,
) {
  const items = last?.items ?? 0;
  return items === 0
    ? t(`admin.job.${jobName}.none`)
    : t(`admin.job.${jobName}.done`, {
        count: items,
        value: new Intl.NumberFormat(locale).format(items),
      });
}

/** Where a step is. Only the disk walk has much to say about it. */
function progressWords(
  progress: JobProgress | null,
  t: Translator,
  locale: Locale,
): string | null {
  if (!progress) return null;
  return [
    t("admin.storage.scanProgress", { count: progress.items }),
    progress.bytes ? formatBytes(progress.bytes, locale) : null,
    progress.where,
  ]
    .filter(Boolean)
    .join(" · ");
}
