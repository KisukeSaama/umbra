import { when } from "@/components/admin/sync/when";
import type { Locale, Translator } from "@/lib/i18n";
import type { JobStatusRow, SyncStatus } from "@/lib/jobs";
import { cn } from "@/lib/utils";

/**
 * Did it work, and when is the next one: the page in one sentence.
 *
 * What is broken is said by what it does to the members, since the name of a
 * step tells nobody whether it can wait until tomorrow.
 */
export function Headline({
  status,
  progress,
  t,
  locale,
  now,
}: {
  status: SyncStatus;
  /** What the step on its feet has gone through. */
  progress: string | null;
  t: Translator;
  locale: Locale;
  now: Date;
}) {
  const { steps, cycle, lastPassAt, nextPassAt, stalled } = status;
  const failing = steps.filter(({ failingSince }) => failingSince);
  const place = position(steps, cycle);

  if (place)
    return (
      <Sentence
        words={
          place.alone
            ? t("admin.sync.runningOne", {
                step: t(`admin.job.${place.step.jobName}`),
              })
            : t("admin.sync.running")
        }
      >
        {place.alone ? (
          progress
        ) : (
          <>
            <span
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={steps.length}
              aria-valuenow={place.index}
              aria-label={t("admin.sync.running")}
              className="mb-3 flex max-w-md gap-1"
            >
              {steps.map(({ jobName }, index) => (
                <span
                  key={jobName}
                  className={cn(
                    "h-1.5 flex-1 rounded-full",
                    index < place.index
                      ? "bg-primary"
                      : index === place.index
                        ? "bg-primary/60 animate-pulse motion-reduce:animate-none"
                        : "bg-foreground/10",
                  )}
                />
              ))}
            </span>
            {[
              t("admin.sync.step", {
                position: place.index + 1,
                count: steps.length,
              }),
              t(`admin.job.${place.step.jobName}`),
              progress,
            ]
              .filter(Boolean)
              .join(" · ")}
          </>
        )}
      </Sentence>
    );

  if (!lastPassAt) return <Sentence words={t("admin.sync.never")} />;

  const last = when(lastPassAt, t, locale, now);
  if (stalled)
    return (
      <Sentence
        alarming
        words={t("admin.sync.stalled", {
          when: new Intl.DateTimeFormat(locale, {
            dateStyle: "long",
            timeStyle: "short",
          }).format(lastPassAt),
        })}
      >
        {t("admin.sync.stalledEffect")}
      </Sentence>
    );

  return (
    <Sentence
      alarming={failing.length > 0}
      words={
        failing.length === 0
          ? t("admin.sync.fine")
          : failing.length === 1
            ? t(`admin.job.${failing[0].jobName}.effect`)
            : t("admin.sync.broken", { count: failing.length })
      }
    >
      {[
        t("admin.sync.lastPass", { when: last }),
        nextPassAt
          ? t("admin.sync.nextPass", {
              time: new Intl.DateTimeFormat(locale, {
                timeStyle: "short",
              }).format(nextPassAt),
            })
          : null,
      ]
        .filter(Boolean)
        .join(" · ")}
    </Sentence>
  );
}

function Sentence({
  words,
  alarming = false,
  children,
}: {
  words: string;
  alarming?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div aria-live="polite" className="space-y-4">
      <p
        className={cn(
          "font-heading max-w-[20ch] text-[2.75rem] leading-[1] text-balance sm:text-6xl xl:text-7xl",
          alarming && "text-destructive",
        )}
      >
        {words}
      </p>
      {children ? (
        <div className="text-muted-foreground text-lg tabular-nums">
          {children}
        </div>
      ) : null}
    </div>
  );
}

/**
 * How far the work is. Null when nothing is on its feet.
 *
 * Between two steps nothing is running and the pass is not over, so the place
 * is then the step after the last one done. A step is alone when none of those
 * before it ran with it: started by itself, or the disk walk from its page.
 */
function position(
  steps: JobStatusRow[],
  cycle: SyncStatus["cycle"],
): { step: JobStatusRow; index: number; alone: boolean } | null {
  const running = steps.findIndex((step) => step.running);
  if (!cycle && running < 0) return null;

  const done = steps.findLastIndex(
    ({ last }) => cycle && last && last.startedAt >= cycle.startedAt,
  );
  const index = running < 0 ? Math.min(done + 1, steps.length - 1) : running;
  return {
    step: steps[index],
    index,
    alone: running > 0 && done < 0,
  };
}
