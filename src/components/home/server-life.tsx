import type { ReactNode } from "react";

import { SectionHeading } from "@/components/section";
import type { MonthlyStats } from "@/lib/domain/analytics";
import { getI18n } from "@/lib/i18n/server";

/**
 * What keeps the server going, gathered in one place.
 *
 * The open question, the latest note and the room left used to sit at three
 * heights of the page, and the month's figures in a strip of their own above
 * the posters. They are one subject, so they are one row: a member who cares
 * finds all of it at once, and one who came for a film passes it in one scroll.
 *
 * The figures are a sentence rather than a strip, because nobody acts on them.
 * They are aggregates by construction: the counters have no account column.
 */
export async function ServerLife({
  stats,
  children,
}: {
  stats: MonthlyStats;
  children: ReactNode;
}) {
  const { t, locale } = await getI18n();
  const figures = [
    { key: "stats.newContent", count: stats.newContent },
    { key: "stats.newEpisodes", count: stats.newEpisodes },
    { key: "stats.requestsHandled", count: stats.requestsHandled },
  ] as const;
  const list = figures
    .filter(({ count }) => count > 0)
    .map(({ key, count }) => t(key, { count }));

  return (
    <section>
      <SectionHeading
        title={t("section.serverLife")}
        href="/news"
        className={list.length > 0 ? "mb-1" : undefined}
      />
      {list.length > 0 ? (
        <p className="text-muted-foreground mb-4 text-sm tabular-nums">
          {t("section.last30Days", {
            list: new Intl.ListFormat(locale).format(list),
          })}
        </p>
      ) : null}
      {/* As many columns as there are cards, so a week without a question
          leaves two wide cards rather than a hole. */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
        {children}
      </div>
    </section>
  );
}
