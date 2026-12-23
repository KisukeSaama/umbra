import type { ReactNode } from "react";

import { StepBar } from "@/components/step-bar";
import type { TranslationKey } from "@/lib/i18n";
import { getTranslator } from "@/lib/i18n/server";

/**
 * Where a thing has got to: a bar for the shape of the wait, and one word for
 * the present.
 *
 * Only the step it is at is named. Three labels under every line of a list were
 * the same three words repeated down the page, and the one that mattered had to
 * be found among them. What belongs to the wait (its date, the way out of it)
 * is handed in and stands on the line of the word.
 */
export async function Timeline({
  status,
  steps,
  prefix,
  children,
}: {
  status: string;
  steps: readonly string[];
  prefix: string;
  children?: ReactNode;
}) {
  const t = await getTranslator();

  return (
    <div className="space-y-2">
      <StepBar reached={steps.indexOf(status)} total={steps.length} />
      <div className="flex flex-wrap items-baseline gap-x-2.5">
        <p className="text-sm font-medium">
          {t(`${prefix}.${status}` as TranslationKey)}
        </p>
        {children}
      </div>
    </div>
  );
}
