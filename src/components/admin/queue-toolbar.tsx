import Link from "next/link";
import type { ReactNode } from "react";

import { QueueOrderMenu } from "@/components/admin/queue-order";
import { QueueSearch } from "@/components/admin/queue-search";
import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/lib/i18n/server";
import {
  defaultQueueOrder,
  type QueueOrder,
  type QueueStage,
} from "@/lib/queue";
import { cn } from "@/lib/utils";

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
 * before it is opened. The active choice is Quiet Sand, as in the admin nav:
 * ochre stays with the buttons that act.
 *
 * Which order is the default depends on the stage (see `defaultQueueOrder`), so
 * a change of stage keeps "most wanted" but lets the new stage read by date its
 * own way.
 *
 * The search box narrows every stage at once, and the counts on the stages are
 * the rows that match: see `QueueSearch`. The links keep it, so changing stage
 * or order does not lose what was being looked for.
 *
 * The pager, when the page hands one in, sits at the end of the bar: the next
 * page is reached from where the reader already is, without scrolling past
 * every row first. The bar at the foot of the list stays for whoever did.
 *
 * On a phone the stages take a line of their own, side by side whatever their
 * counts, and what narrows or sorts them takes the next.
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
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      {/* A segmented control: the track carries the surface, so no option is
          words floating on the page, and the chosen one is lifted out of it as
          a sheet. */}
      <nav
        aria-label={t("admin.queue.stages")}
        className="umbra-rail bg-foreground/5 inset-ring-foreground/8 flex w-full gap-0.5 overflow-x-auto rounded-lg p-0.5 inset-ring sm:w-auto"
      >
        {stages.map((one) => (
          <Link
            key={one}
            href={href({ stage: one })}
            aria-current={one === stage ? "page" : undefined}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "hover:bg-foreground/6 flex-auto bg-transparent gap-1 px-1 inset-ring-0 max-sm:text-xs sm:px-3 pointer-coarse:h-11",
              one === stage &&
                // At night the sheet is too close to the track to read as
                // chosen, so the lift is a stronger wash of the ink instead.
                "bg-card text-foreground inset-ring-foreground/10 hover:bg-card dark:bg-foreground/12 dark:hover:bg-foreground/12 inset-ring shadow-xs",
            )}
          >
            {t(STAGE_KEYS[one])}
            <span className="text-muted-foreground tabular-nums">
              {counts[one] ?? 0}
            </span>
          </Link>
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 items-center gap-2 max-sm:basis-full sm:justify-end">
        <QueueSearch
          pathname={pathname}
          query={params.toString()}
          search={search}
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
