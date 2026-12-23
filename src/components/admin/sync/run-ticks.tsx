import { formatDateTime } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";
import type { JobRun } from "@/lib/jobs";
import { HISTORY_RUNS } from "@/lib/jobs/history";
import { cn } from "@/lib/utils";

/**
 * How the last runs of a step went, one mark each, the latest on the right.
 *
 * What it tells apart is one bad night from a step that has stopped working.
 * Shape as well as colour: a run that went well is short, one that failed takes
 * the whole height. The places not reached yet stay marked, so the columns of
 * every step line up.
 */
export function RunTicks({
  runs,
  t,
  locale,
}: {
  runs: JobRun[];
  t: Translator;
  locale: Locale;
}) {
  const ended = runs.filter(({ status }) => status !== "running");
  const good = ended.filter(({ status }) => status === "success").length;
  return (
    <div
      role="img"
      aria-label={t("admin.jobs.ticks", { good, count: ended.length })}
      className="flex h-5 items-end justify-end gap-[3px] xl:gap-1"
    >
      {Array.from({ length: HISTORY_RUNS - runs.length }, (_, index) => (
        <span key={index} className="bg-foreground/8 h-0.5 w-1.5 xl:w-2.5" />
      ))}
      {runs.toReversed().map((run) => (
        <span
          key={run.startedAt.getTime()}
          title={`${formatDateTime(run.startedAt, locale)} · ${t(
            run.status === "running"
              ? "admin.jobs.running"
              : run.status === "failure"
                ? "admin.jobs.failed"
                : "admin.jobs.ok",
          )}`}
          className="flex h-full w-1.5 xl:w-2.5 items-end"
        >
          <span
            className={cn(
              "w-full rounded-[2px]",
              run.status === "failure"
                ? "bg-destructive h-full"
                : run.status === "running"
                  ? "bg-primary h-3 animate-pulse motion-reduce:animate-none"
                  : "bg-foreground/30 h-3",
            )}
          />
        </span>
      ))}
    </div>
  );
}
