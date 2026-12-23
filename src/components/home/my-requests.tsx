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
 * It is the question a member who asked for something comes back with. What
 * landed is an answer and what is still coming is a wait, so they do not look
 * alike: the first is an orange card with a poster large enough to want, the
 * second stands on the bare page with the step it is at. Somebody who asked for nothing never
 * sees the row.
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
          const href = `/title/${row.media.kind}/${row.media.providerId}`;
          const season =
            entry.kind === "ask" && entry.ask.seasonNumber !== null
              ? t("report.season", { number: entry.ask.seasonNumber })
              : null;

          if (reached === steps.length - 1)
            return (
              <Link
                key={row.id}
                href={href}
                className="umbra-sun group focus-visible:outline-ring flex w-80 shrink-0 snap-start items-center gap-5 overflow-hidden rounded-3xl py-5 pr-5 pl-6 outline-2 -outline-offset-4 outline-transparent sm:w-96"
              >
                <div className="w-24 shrink-0 -rotate-3">
                  <Poster
                    src={row.media.posterUrl}
                    alt={row.media.title}
                    captioned
                    sizes="6rem"
                    className="border-0 shadow-lg"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-heading line-clamp-3 text-[1.75rem] leading-[1.05] text-balance group-hover:underline">
                    {row.media.title}
                  </p>
                  <p className="mt-3 flex items-center gap-1.5 text-base font-medium">
                    <CheckIcon className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">
                      {t("home.arrived")}
                      {season ? ` · ${season}` : null}
                    </span>
                  </p>
                </div>
              </Link>
            );

          const label =
            row.status === "postponed"
              ? t("activity.onHold")
              : t(
                  `${entry.kind === "request" ? "activity" : "ask"}.timeline.${row.status}` as TranslationKey,
                );
          return (
            <Link
              key={row.id}
              href={href}
              className="group focus-visible:ring-ring/50 flex w-72 shrink-0 snap-start items-center gap-4 rounded-xl px-2 outline-none focus-visible:ring-3 focus-visible:ring-inset"
            >
              <div className="w-24 shrink-0">
                <Poster
                  src={row.media.posterUrl}
                  alt={row.media.title}
                  captioned
                  sizes="6rem"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-base leading-snug font-semibold group-hover:underline">
                  {row.media.title}
                </p>
                <p className="text-muted-foreground mb-3 truncate text-sm">
                  {label}
                  {season ? ` · ${season}` : null}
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
