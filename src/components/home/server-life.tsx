import { Children, type ReactNode } from "react";

import { SectionHeading } from "@/components/section";
import type { MonthlyStats } from "@/lib/domain/analytics";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

/**
 * What keeps the server going, gathered in one dark area across the page.
 *
 * The latest note, the open question and the room left are one subject, so they
 * share one plane, told apart by hairlines rather than boxed into cards: a
 * member who cares finds all of it at once, and one who came for a film sees
 * where it starts and where it ends.
 *
 * The month's figures close it, set as figures because that is all they are:
 * nobody acts on them. They are aggregates by construction: the counters have
 * no account column.
 */
export async function ServerLife({
  stats,
  children,
}: {
  stats: MonthlyStats;
  children: ReactNode;
}) {
  const { t, locale } = await getI18n();
  const number = new Intl.NumberFormat(locale);
  const figures = (
    [
      { key: "stats.newContent", count: stats.newContent },
      { key: "stats.newEpisodes", count: stats.newEpisodes },
      { key: "stats.requestsHandled", count: stats.requestsHandled },
    ] as const
  ).filter(({ count }) => count > 0);
  // An absent piece leaves no empty column behind it.
  const columns = Children.toArray(children);

  return (
    <section className="dark umbra-night dark:bg-card! umbra-cut-head">
      <div className="umbra-container pt-[calc(var(--umbra-slant)+3.5rem)] pb-16 sm:pt-[calc(var(--umbra-slant)+5rem)] sm:pb-24">
        <SectionHeading
          title={t("section.serverLife")}
          href="/news"
          className="mb-8 sm:mb-10"
        />
        <div
          className={cn(
            "grid grid-cols-1 gap-y-10",
            columns.length === 2 &&
              "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]",
            columns.length > 2 &&
              "lg:grid-cols-3 xl:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,4fr)]",
          )}
        >
          {columns.map((column, index) => (
            <div
              key={index}
              className={cn(
                "umbra-hairline min-w-0",
                index > 0 &&
                  "border-t pt-10 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7 xl:pl-14",
                index < columns.length - 1 && "lg:pr-7 xl:pr-14",
              )}
            >
              {column}
            </div>
          ))}
        </div>

        {figures.length > 0 ? (
          <div className="umbra-hairline mt-10 border-t pt-8 sm:mt-14 sm:flex sm:items-baseline sm:gap-14">
            <h3 className="text-sm font-medium whitespace-nowrap">
              {t("section.last30Days")}
            </h3>
            <dl className="mt-5 grid grid-cols-3 gap-4 sm:mt-0 sm:flex sm:gap-14">
              {figures.map(({ key, count }) => (
                <div
                  key={key}
                  className="flex flex-col-reverse justify-end gap-2 sm:flex-row-reverse sm:items-baseline sm:gap-3"
                >
                  <dt className="text-muted-foreground text-xs leading-snug sm:text-sm">
                    {t(key, { count })}
                  </dt>
                  <dd className="umbra-figure text-5xl">
                    {number.format(count)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </div>
    </section>
  );
}
