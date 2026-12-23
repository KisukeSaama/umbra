import type { ReactNode } from "react";

import { FilterLink, Filters } from "@/components/admin/filters";
import { QueueOrderMenu } from "@/components/admin/queue-order";
import { SearchBox } from "@/components/admin/search-box";
import { getI18n } from "@/lib/i18n/server";
import {
  defaultQueueOrder,
  type QueueOrder,
  type QueueStage,
} from "@/lib/queue";

const STAGE_KEYS = {
  todo: "admin.queue.stage.todo",
  doing: "admin.queue.stage.doing",
  later: "admin.queue.stage.later",
  done: "admin.queue.stage.done",
  all: "admin.queue.stage.all",
} as const;

/**
 * The bar above a queue: which stage is shown, and in what order.
 *
 * Plain links, so a filtered queue is an address that can be shared. Either
 * change goes back to page one, since page four of another cut is not the same
 * rows. Each stage carries its count, so a stage with nothing in it is known
 * before it is opened.
 *
 * Which order is the default depends on the stage (see `defaultQueueOrder`), so
 * a change of stage keeps "most wanted" but lets the new stage read by date its
 * own way.
 *
 * The search box narrows every stage at once, and the counts on the stages are
 * the rows that match: see `SearchBox`. The links keep it, so changing stage
 * or order does not lose what was being looked for.
 *
 * The pager, when the page hands one in, sits at the end of the bar: the next
 * page is reached from where the reader already is, without scrolling past
 * every row first. The bar at the foot of the list stays for whoever did.
 *
 * Until the two fit side by side the stages take a line of their own, on a
 * phone whatever their counts, and what narrows or sorts them takes the next.
 */
export async function QueueToolbar({
  stage,
  order,
  search,
  stages,
  counts,
  pathname,
  params,
  select,
  pager,
}: {
  stage: QueueStage;
  order: QueueOrder;
  /** What the queue was searched for, as `parseQueueSearch` read it. */
  search: string;
  /** The stages this queue is cut into: the report queue has no `later`. */
  stages: readonly QueueStage[];
  counts: Partial<Record<QueueStage, number>>;
  pathname: string;
  params: URLSearchParams;
  /** What starts a selection, in a queue worked several rows at a time. */
  select?: ReactNode;
  /** A compact `Pagination`, drawn last. */
  pager?: ReactNode;
}) {
  const { t } = await getI18n();

  const href = (change: { stage?: QueueStage; order?: QueueOrder }) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    const nextStage = change.stage ?? stage;
    const nextOrder =
      change.order ??
      (change.stage && order !== "wanted"
        ? defaultQueueOrder(nextStage)
        : order);
    if (nextStage === "todo") next.delete("stage");
    else next.set("stage", nextStage);
    if (nextOrder === defaultQueueOrder(nextStage)) next.delete("order");
    else next.set("order", nextOrder);
    const query = next.toString();
    return `${pathname}${query ? `?${query}` : ""}`;
  };

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pb-2">
      <Filters label={t("admin.queue.stages")}>
        {stages.map((one) => (
          <FilterLink
            key={one}
            href={href({ stage: one })}
            active={one === stage}
            count={counts[one] ?? 0}
          >
            {t(STAGE_KEYS[one])}
          </FilterLink>
        ))}
      </Filters>

      <div className="flex min-w-0 flex-1 items-center gap-2 max-2xl:basis-full 2xl:justify-end">
        <SearchBox
          pathname={pathname}
          query={params.toString()}
          search={search}
          placeholder={t("admin.queue.searchPlaceholder")}
          label={t("admin.queue.search")}
        />
        <QueueOrderMenu
          order={order}
          hrefs={{
            oldest: href({ order: "oldest" }),
            recent: href({ order: "recent" }),
            wanted: href({ order: "wanted" }),
          }}
        />
        {select}
        {pager}
      </div>
    </div>
  );
}
