import Link from "next/link";

import { SearchButton } from "@/components/command-palette";
import { CheckIcon } from "@/components/icons";
import { Poster } from "@/components/poster";
import { StepBar } from "@/components/step-bar";
import type { FollowUpEntry } from "@/lib/domain/follow-up";
import type { TranslationKey } from "@/lib/i18n";
import { getTranslator } from "@/lib/i18n/server";
import { ASK_STEPS, REQUEST_STEPS } from "@/lib/requests";

/** As many as are read at a glance; the rest is one press away. */
export const REQUESTS_AT_A_GLANCE = 3;

/**
 * Where your own requests have got to, beside the news and before any film.
 *
 * It is the question a member who asked for something comes back with, so each
 * line answers it whole: which title, what state, how far along. What has landed
 * comes first and says so in orange. Somebody who asked for nothing finds the
 * way to ask instead.
 */
export async function RequestsCard({ entries }: { entries: FollowUpEntry[] }) {
  const t = await getTranslator();

  return (
    <section className="umbra-paper bg-card text-foreground ring-foreground/10 flex min-w-0 flex-col rounded-3xl px-5 pt-5 pb-3 ring-1 sm:px-7 sm:pt-6 dark:bg-card">
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 className="umbra-heading-3">{t("section.myRequests")}</h2>
        {entries.length > 0 ? (
          <Link
            href="/activity"
            className="focus-visible:ring-ring rounded-md text-sm underline underline-offset-4 outline-none focus-visible:ring-3 pointer-coarse:py-2"
          >
            {t("home.seeAll")}
          </Link>
        ) : null}
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-1 flex-col items-start justify-center gap-4 pt-1 pb-4">
          <p className="text-base">{t("activity.noneLive")}</p>
          <SearchButton label={t("activity.find")} />
        </div>
      ) : (
        <ul className="divide-foreground/10 flex-1 divide-y">
          {entries.map((entry) => (
            <Line key={rowOf(entry).id} entry={entry} t={t} />
          ))}
        </ul>
      )}
    </section>
  );
}

function rowOf(entry: FollowUpEntry) {
  return entry.kind === "request" ? entry.request : entry.ask;
}

function Line({
  entry,
  t,
}: {
  entry: FollowUpEntry;
  t: Awaited<ReturnType<typeof getTranslator>>;
}) {
  const row = rowOf(entry);
  const steps: readonly string[] =
    entry.kind === "request" ? REQUEST_STEPS : ASK_STEPS;
  const reached = steps.indexOf(row.status);
  const here = reached === steps.length - 1;
  const season =
    entry.kind === "ask" && entry.ask.seasonNumber !== null
      ? t("report.season", { number: entry.ask.seasonNumber })
      : null;
  const label = here
    ? t("home.arrived")
    : row.status === "postponed"
      ? t("activity.onHold")
      : t(
          `${entry.kind === "request" ? "activity" : "ask"}.timeline.${row.status}` as TranslationKey,
        );

  return (
    <li>
      <Link
        href={`/title/${row.media.kind}/${row.media.providerId}`}
        className="group focus-visible:ring-ring flex items-center gap-3 rounded-lg py-2.5 sm:gap-4 outline-none focus-visible:ring-3"
      >
        <span className="w-11 shrink-0">
          <Poster
            src={row.media.posterUrl}
            alt=""
            sizes="3rem"
            className="rounded-md"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-base leading-snug font-semibold group-hover:underline">
            {row.media.title}
          </span>
          {season ? (
            <span className="text-muted-foreground block truncate text-xs">
              {season}
            </span>
          ) : null}
        </span>
        {here ? (
          <span className="bg-primary text-primary-foreground flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium">
            <CheckIcon className="size-3.5" aria-hidden />
            {label}
          </span>
        ) : (
          <span className="w-24 shrink-0 text-sm min-[24rem]:w-28 sm:w-30">
            {label}
            {/* On hold is off the path: a reason in words, never an empty bar. */}
            {reached < 0 ? null : (
              <StepBar
                reached={reached}
                total={steps.length}
                className="mt-1.5"
              />
            )}
          </span>
        )}
      </Link>
    </li>
  );
}
