import type { ReactNode } from "react";

import {
  BAR,
  BAR_SEARCH,
  FilterLink,
  Filters,
} from "@/components/admin/filters";
import { QueueKindMenu } from "@/components/admin/queue-kind";
import { QueueOrderMenu } from "@/components/admin/queue-order";
import { PinnedBar } from "@/components/admin/pinned-bar";
import { SearchBox } from "@/components/admin/search-box";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import {
  QUEUE_KINDS,
  QUEUE_ORDERS,
  queueHref,
  type QueueKind,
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
 * The search box narrows every stage at once, and the counts on the stages are
 * the rows that match: see `SearchBox`. The links keep it, so changing stage
 * or order does not lose what was being looked for.
 *
 * The request queue can also be cut to films or series, which narrows the
 * counts as the search does. The report queue hands no kind in and has no menu.
 *
 * The pager, when the page hands one in, sits at the end of the bar: the next
 * page is reached from where the reader already is, without scrolling past
 * every row first. The bar at the foot of the list stays for whoever did.
 *
 * The bar stays on screen while the rows go by, so a stage, a search or
 * the next page is one press away from any row. It is kept to one line for that
 * reason, two on a phone: the search takes the room that is left, and where the queue has
 * columns it is sorted by their names rather than from here.
 */
export function QueueToolbar({
  stage,
  order,
  search,
  kind,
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
  /** Films, series or both, in a queue that can be cut that way. */
  kind?: QueueKind;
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
  const { t } = useI18n();

  const href = (change: Parameters<typeof queueHref>[3]) =>
    queueHref(pathname, params, { stage, order }, change);

  return (
    <PinnedBar
      showing={params.toString()}
      className={cn(BAR, "xl:shadow-none!")}
    >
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

      <SearchBox
        pathname={pathname}
        query={params.toString()}
        search={search}
        placeholder={t("admin.queue.searchPlaceholder")}
        label={t("admin.queue.search")}
        className={BAR_SEARCH}
      />

      <div
        data-bar-tools
        className="flex shrink-0 items-center gap-2 max-sm:gap-1"
      >
        {kind ? (
          <QueueKindMenu
            kind={kind}
            hrefs={
              Object.fromEntries(
                QUEUE_KINDS.map((one) => [one, href({ kind: one })]),
              ) as Record<QueueKind, string>
            }
          />
        ) : null}
        <QueueOrderMenu
          order={order}
          hrefs={
            Object.fromEntries(
              QUEUE_ORDERS.map((one) => [one, href({ order: one })]),
            ) as Record<QueueOrder, string>
          }
        />
        {select}
        {pager}
      </div>
    </PinnedBar>
  );
}
