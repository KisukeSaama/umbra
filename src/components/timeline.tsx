import type { ReactNode } from "react";

import { StepBar } from "@/components/step-bar";
import type { TranslationKey } from "@/lib/i18n";
import { getTranslator } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

/**
 * Where a thing has got to: a bar for the shape of the wait, and one word for
 * the present.
 *
 * Only the step it is at is named. Three labels under every line of a list were
 * the same three words repeated down the page, and the one that mattered had to
 * be found among them. The one title that leads the page has the room, and
 * there `named` says every step once, for whoever has never seen the bar.
 * What belongs to the wait (its date, the way out of it) is handed in and
 * stands on the line of the word.
 */
export async function Timeline({
  status,
  steps,
  prefix,
  named = false,
  children,
}: {
  status: string;
  steps: readonly string[];
  prefix: string;
  named?: boolean;
  children?: ReactNode;
}) {
  const t = await getTranslator();
  const reached = steps.indexOf(status);
  const name = (step: string) => t(`${prefix}.${step}` as TranslationKey);

  if (named)
    return (
      <ol className="flex gap-2">
        {steps.map((step, index) => (
          <li
            key={step}
            aria-current={index === reached ? "step" : undefined}
            className="min-w-0 flex-1"
          >
            <span
              aria-hidden
              className={cn(
                "block h-3 rounded-full",
                index <= reached ? "bg-primary" : "bg-foreground/20",
              )}
            />
            <span
              className={cn(
                "mt-3 block text-sm leading-snug text-balance sm:text-lg",
                index === reached
                  ? "font-semibold"
                  : index > reached && "text-muted-foreground",
              )}
            >
              {name(step)}
            </span>
          </li>
        ))}
      </ol>
    );

  return (
    <div className="space-y-2.5">
      <StepBar reached={reached} total={steps.length} className="[&>*]:h-2.5" />
      <div className="flex flex-wrap items-baseline gap-x-3">
        <p className="text-base font-semibold sm:text-lg">{name(status)}</p>
        {children}
      </div>
    </div>
  );
}
