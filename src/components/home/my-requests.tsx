import Link from "next/link";

import { CheckIcon } from "@/components/icons";
import { Poster } from "@/components/poster";
import { Rail } from "@/components/rail";
import { SectionHeading } from "@/components/section";
import { StepBar } from "@/components/step-bar";
import type { FollowUpEntry } from "@/lib/domain/follow-up";
import type { TranslationKey } from "@/lib/i18n";
import { getTranslator } from "@/lib/i18n/server";
import { ASK_STEPS, REQUEST_STEPS } from "@/lib/requests";

/**
 * Where your own requests have got to, before anything else on the page.
 *
 * It is the question a member who asked for something comes back with, and it
 * used to take a trip to another page. One short row: the title, the step it is
 * at, and what just landed first. Somebody who asked for nothing never sees it.
 */
export async function MyRequests({ entries }: { entries: FollowUpEntry[] }) {
  if (entries.length === 0) return null;
  const t = await getTranslator();

  return (
    <section>
      <SectionHeading title={t("section.myRequests")} href="/activity" />
      <Rail name="my-requests" arrows="center">
        {entries.map((entry) => {
          const row = entry.kind === "request" ? entry.request : entry.ask;
          const steps: readonly string[] =
            entry.kind === "request" ? REQUEST_STEPS : ASK_STEPS;
          const reached = steps.indexOf(row.status);
          const arrived = reached === steps.length - 1;
          const label =
            row.status === "postponed"
              ? t("activity.onHold")
              : t(
                  `${entry.kind === "request" ? "activity" : "ask"}.timeline.${row.status}` as TranslationKey,
                );
          return (
            <Link
              key={row.id}
              href={`/title/${row.media.kind}/${row.media.providerId}`}
              className="group bg-card ring-foreground/10 hover:ring-foreground/20 focus-visible:ring-ring/50 flex w-72 shrink-0 snap-start items-center gap-3 rounded-xl p-2.5 pr-4 ring-1 transition-shadow outline-none ring-inset focus-visible:ring-3"
            >
              <div className="w-12 shrink-0">
                <Poster
                  src={row.media.posterUrl}
                  alt={row.media.title}
                  captioned
                  sizes="3rem"
                  className="rounded-md"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="truncate text-sm leading-tight font-medium group-hover:underline">
                  {row.media.title}
                </p>
                <p className="text-muted-foreground flex items-center gap-1 text-xs">
                  {arrived ? (
                    <CheckIcon className="text-primary size-3" aria-hidden />
                  ) : null}
                  <span
                    className={
                      arrived ? "text-foreground font-medium" : undefined
                    }
                  >
                    {label}
                  </span>
                  {entry.kind === "ask" && entry.ask.seasonNumber !== null ? (
                    <span className="truncate">
                      {" · "}
                      {t("report.season", { number: entry.ask.seasonNumber })}
                    </span>
                  ) : null}
                </p>
                <StepBar reached={reached} total={steps.length} />
              </div>
            </Link>
          );
        })}
      </Rail>
    </section>
  );
}
