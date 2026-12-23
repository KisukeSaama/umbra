import { formatPercent } from "@/components/formatting";
import type { PollView } from "@/lib/domain/polls";
import type { Locale, Translator } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { pollOutcome } from "@/lib/votes";

/**
 * What a closed question came to, said as a decision rather than as a chart.
 *
 * Seeing that the answer was taken is what makes the next question worth
 * answering, so the choice is the large line and the figures are one sentence.
 * It speaks for everybody: whether this member voted, or for what, is theirs.
 */
export function PollOutcome({
  poll,
  t,
  locale,
  className,
}: {
  poll: PollView;
  t: Translator;
  locale: Locale;
  className?: string;
}) {
  const { winners, others } = pollOutcome(poll);
  const list = (labels: string[]) => new Intl.ListFormat(locale).format(labels);

  if (winners.length === 0)
    return (
      <p
        id={poll.id}
        className={cn("text-muted-foreground text-sm", className)}
      >
        {t("poll.outcome.none")}
      </p>
    );

  const percent = formatPercent(winners[0].share, locale);
  return (
    <div
      id={poll.id}
      className={cn("bg-secondary/60 rounded-xl p-5 sm:p-6", className)}
    >
      <p className="text-muted-foreground text-sm">{t("poll.outcome")}</p>
      <p className="mt-0.5 text-2xl leading-tight font-semibold tracking-tight text-balance">
        {list(winners.map((option) => option.label))}
      </p>
      <p className="text-muted-foreground mt-1.5 text-sm text-pretty">
        {others.length > 0
          ? t("poll.outcome.ahead", {
              percent,
              list: list(others.map((option) => option.label)),
            })
          : t("poll.outcome.share", { percent })}
      </p>
    </div>
  );
}
