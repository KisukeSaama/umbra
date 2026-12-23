import { StepBar } from "@/components/step-bar";
import type { TranslationKey } from "@/lib/i18n";
import { getTranslator } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

/**
 * Where a thing has got to, as a line rather than a word.
 *
 * A status on its own tells you the present; the line tells you the shape of
 * the wait, which is the actual question someone opens this page with. A
 * refusal ends the line early rather than pretending the rest is still ahead.
 */
export async function Timeline({
  status,
  steps,
  prefix,
}: {
  status: string;
  steps: readonly string[];
  prefix: string;
}) {
  const t = await getTranslator();
  const reached = steps.indexOf(status);
  const stopped = reached === -1;

  if (stopped)
    return (
      <p className="text-muted-foreground text-sm">
        {t(`${prefix}.${status}` as TranslationKey)}
      </p>
    );

  return (
    <div className="space-y-1.5">
      <StepBar reached={reached} total={steps.length} />
      {/* On a phone the step it is at stands alone under the bar: three labels
          in a third of a card each would wrap over one another. */}
      <ol className="flex gap-1">
        {steps.map((step, index) => (
          <li
            key={step}
            aria-current={index === reached ? "step" : undefined}
            className={cn(
              "min-w-0 text-xs sm:flex-1",
              index === reached
                ? "text-foreground font-medium"
                : "text-muted-foreground max-sm:sr-only",
            )}
          >
            {t(`${prefix}.${step}` as TranslationKey)}
          </li>
        ))}
      </ol>
    </div>
  );
}
