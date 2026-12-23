import type { Metadata } from "next";

import { ActionButton } from "@/components/admin/action-button";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { formatDuration } from "@/components/admin/duration";
import {
  CheckCircleIcon,
  ClockIcon,
  ErrorCircleIcon,
  SpinnerIcon,
} from "@/components/icons";
import { requireStaffPage } from "@/lib/auth/session";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { TranslationKey } from "@/lib/i18n";
import { getI18n, getTranslator } from "@/lib/i18n/server";
import { jobStatus, syncCycleRunning, type JobStatusRow } from "@/lib/jobs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("meta.admin", { section: t("admin.nav.sync") }) };
}

/**
 * Synchronisation.
 *
 * Job names and timestamps answer a question only the person who wrote them
 * could ask. What an administrator wants to know is plainer: what does this
 * machine do on its own, did it work, and when.
 *
 * So every step is named in words, says what it is for, and reports its last
 * attempt. The identifier stays, small and in monospace, because it is what
 * appears in the logs.
 *
 * Nothing here is an uptime indicator: if this page answered, Umbra is up.
 */
export default async function AdminSyncPage() {
  await requireStaffPage();
  const { t, locale } = await getI18n();
  const [jobs, cycling] = await Promise.all([jobStatus(), syncCycleRunning()]);
  const failing = jobs.filter((job) => job.lastStatus === "failure");
  // The cycle covers the gaps between its steps; a step running on its own,
  // the disk walk started from the storage page, counts as well.
  const working = cycling || jobs.some((job) => job.lastStatus === "running");

  return (
    <>
      {/* A cycle takes minutes. Left open, or opened again halfway through,
          this page follows it rather than freezing on the moment it was
          rendered. */}
      <AutoRefresh active={working} />

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        {failing.length > 0 ? (
          <p className="text-destructive text-base">
            {t("admin.sync.failing", { count: failing.length })}
          </p>
        ) : (
          <p className="text-muted-foreground text-base">
            {t("admin.sync.explain")}
          </p>
        )}
        <ActionButton
          url="/api/admin/jobs/run"
          method="POST"
          className="pointer-coarse:h-11"
        >
          {t("admin.jobs.runNow")}
        </ActionButton>
      </div>

      <ul className="divide-border/70 border-border/70 divide-y border-y">
        {jobs.map((job) => (
          <JobRow key={job.jobName} job={job} locale={locale} t={t} />
        ))}
      </ul>
    </>
  );
}

/**
 * One step: what it does on the left, how it went last time on the right, in
 * one column the eye runs down to find the one that did not work.
 */
function JobRow({
  job,
  locale,
  t,
}: {
  job: JobStatusRow;
  locale: "en" | "fr";
  t: (key: TranslationKey, values?: Record<string, string | number>) => string;
}) {
  const facts = [
    job.lastItems !== null
      ? t("admin.jobs.items", { count: job.lastItems })
      : null,
    job.lastDurationMs !== null
      ? t("admin.jobs.took", { value: formatDuration(job.lastDurationMs, t) })
      : null,
  ].filter(Boolean);

  return (
    <li className="grid gap-x-8 gap-y-2 py-4 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-baseline">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-6 shrink-0 items-center">
          <JobState status={job.lastStatus} />
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-x-2.5 text-base font-medium">
            {t(`admin.job.${job.jobName}` as TranslationKey)}
            {/* What the logs call it. */}
            <span className="text-muted-foreground font-mono text-xs font-normal">
              {job.jobName}
            </span>
          </p>
          <p className="text-muted-foreground max-w-[85ch] text-sm text-pretty">
            {t(`admin.job.${job.jobName}.hint` as TranslationKey)}
          </p>
        </div>
      </div>

      <div className="pl-7 text-sm tabular-nums lg:pl-0 lg:text-right">
        {/* A step on its feet says where it is rather than what it did last
            time: the last success is history the moment a new run starts. */}
        {job.lastStatus === "running" ? (
          <p>
            {t("admin.jobs.status.running")}
            {job.progress ? (
              <span className="text-muted-foreground">
                {" · "}
                {t("admin.jobs.items", { count: job.progress.items })}
                {job.progress.bytes
                  ? ` · ${formatBytes(job.progress.bytes, locale)}`
                  : ""}
                {job.progress.where ? ` · ${job.progress.where}` : ""}
              </span>
            ) : null}
          </p>
        ) : job.lastSuccessAt ? (
          <p>
            <span className="sr-only">{t("admin.jobs.lastSuccess")} </span>
            {formatDateTime(job.lastSuccessAt, locale)}
          </p>
        ) : (
          <p className="text-muted-foreground">{t("admin.jobs.never")}</p>
        )}
        {facts.length > 0 ? (
          <p className="text-muted-foreground">{facts.join(" · ")}</p>
        ) : null}
      </div>

      {/* Worded here, in the reader's language; the technical detail stays as
          recorded, in monospace, because it is what matches the logs. */}
      {job.lastError ? (
        <div className="bg-destructive/10 text-destructive ml-7 space-y-1 rounded-lg px-3 py-2 text-sm break-words lg:col-span-2">
          <p>{t(job.lastError.key, job.lastError.values)}</p>
          {job.lastError.detail ? (
            <p className="font-mono text-xs">{job.lastError.detail}</p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/**
 * How the last attempt went, as a glyph.
 *
 * Written as a component rather than as a function returning one, so the same
 * element type survives a re-render instead of being remounted every time the
 * row is drawn.
 */
function JobState({ status }: { status: string | null }) {
  if (status === "failure")
    return <ErrorCircleIcon className="text-destructive" />;
  if (status === "running")
    return <SpinnerIcon className="text-muted-foreground" />;
  if (status === "success")
    return <CheckCircleIcon className="text-muted-foreground" />;
  return <ClockIcon className="text-muted-foreground" />;
}
