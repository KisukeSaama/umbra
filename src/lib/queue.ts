import type { MediaType, ReportStatus, RequestStatus } from "@/lib/db/schema";
import { sortKey } from "@/lib/sort-key";

/**
 * How the administration queues are cut and read.
 *
 * Both queues are a desk worked through, and a desk is read by what still needs
 * a hand first: a refused request from last week sitting between two new ones
 * is a row the eye has to skip. So a queue is cut into stages, the one waiting
 * on a decision being the default, and each stage is read oldest first, newest
 * first, or by how many members are waiting on a title.
 *
 * Both are carried in the query string, so a filtered and sorted queue is an
 * address that can be shared, and the defaults carry no parameter. So is a
 * search, which narrows every stage at once: the counts on the tabs are the
 * rows that match.
 */

/**
 * Oldest first, as a desk is worked through, newest first to see what has just
 * come in, or the titles the most members are waiting on first, oldest first
 * among equals. Or by title, from either end of the alphabet, to find one.
 */
export const QUEUE_ORDERS = [
  "oldest",
  "recent",
  "wanted",
  "title",
  "title-desc",
] as const;
export type QueueOrder = (typeof QUEUE_ORDERS)[number];

export const QUEUE_STAGES = ["todo", "doing", "later", "done", "all"] as const;

/**
 * Waiting on a decision, taken up and not settled, put off until there is room,
 * settled, or everything.
 */
export type QueueStage = (typeof QUEUE_STAGES)[number];

/**
 * The stages of the report queue: a report is never put off, so it has no
 * `later`. The request queue has every stage.
 */
export const REPORT_QUEUE_STAGES = [
  "todo",
  "doing",
  "done",
  "all",
] as const satisfies readonly QueueStage[];
export type ReportQueueStage = (typeof REPORT_QUEUE_STAGES)[number];

/** Films, series, or both: what the request queue can be narrowed to. */
export const QUEUE_KINDS = ["all", "movie", "tv"] as const satisfies readonly (
  "all" | MediaType
)[];
export type QueueKind = (typeof QUEUE_KINDS)[number];

/** Reads the kind off the query string; anything unknown is both. */
export function parseQueueKind(
  value: string | string[] | null | undefined,
): QueueKind {
  const raw = first(value);
  return QUEUE_KINDS.find((kind) => kind === raw) ?? "all";
}

/** Whether a stage holds reports at all, asks for a season included. */
export function holdsReports(stage: QueueStage): stage is ReportQueueStage {
  return (REPORT_QUEUE_STAGES as readonly QueueStage[]).includes(stage);
}

function first(value: string | string[] | null | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * How a stage reads when nothing is asked for.
 *
 * Work still to do is read oldest first, so nothing is left to linger, and so
 * is what was put off: the first to wait is the first to fetch once there is
 * room. What is settled is looked up rather than worked through, and the one
 * looked for is most often the last to have closed, so it reads newest first,
 * as does the whole queue at once.
 */
export function defaultQueueOrder(stage: QueueStage): QueueOrder {
  return stage === "done" || stage === "all" ? "recent" : "oldest";
}

/**
 * The address of a queue read another way, back on its first page.
 *
 * Which order is the default depends on the stage, so a change of stage lets
 * the new one read by date its own way, and keeps any other order.
 */
export function queueHref(
  pathname: string,
  params: URLSearchParams,
  current: { stage: QueueStage; order: QueueOrder },
  change: { stage?: QueueStage; order?: QueueOrder; kind?: QueueKind },
): string {
  const next = new URLSearchParams(params);
  next.delete("page");
  const stage = change.stage ?? current.stage;
  const byDate = current.order === "oldest" || current.order === "recent";
  const order =
    change.order ??
    (change.stage && byDate ? defaultQueueOrder(stage) : current.order);
  if (stage === "todo") next.delete("stage");
  else next.set("stage", stage);
  if (order === defaultQueueOrder(stage)) next.delete("order");
  else next.set("order", order);
  if (change.kind === "all") next.delete("kind");
  else if (change.kind) next.set("kind", change.kind);
  const query = next.toString();
  return `${pathname}${query ? `?${query}` : ""}`;
}

/** Reads the order off the query string; anything unknown is the default. */
export function parseQueueOrder(
  value: string | string[] | null | undefined,
  stage: QueueStage,
): QueueOrder {
  const raw = first(value);
  return (
    QUEUE_ORDERS.find((order) => order === raw) ?? defaultQueueOrder(stage)
  );
}

/**
 * Reads the stage off the query string; anything unknown, or not one of the
 * stages this queue has, is the default, which every queue has.
 */
export function parseQueueStage<S extends QueueStage = QueueStage>(
  value: string | string[] | null | undefined,
  stages: readonly S[] = QUEUE_STAGES as readonly QueueStage[] as readonly S[],
): S {
  const raw = first(value);
  return stages.find((stage) => stage === raw) ?? ("todo" as S);
}

/**
 * The longest search the queues read, and the most words they split it into.
 *
 * A search is typed by the staff into a box, and is read into one condition
 * per word: the cap keeps a pasted paragraph from becoming a query with a
 * hundred clauses.
 */
const SEARCH_MAX_LENGTH = 100;
const SEARCH_MAX_TERMS = 6;

/**
 * Reads the search off the query string: trimmed, inner runs of spaces made
 * one, cut to a length a person types. Nothing, when nothing is left.
 */
export function parseQueueSearch(
  value: string | string[] | null | undefined,
): string {
  const raw = first(value) ?? "";
  return raw.replace(/\s+/g, " ").trim().slice(0, SEARCH_MAX_LENGTH).trim();
}

/**
 * The words a search is read as.
 *
 * Every word has to be found somewhere on the row, not necessarily in the same
 * place, so "dune kisu" finds the Dune that kisu asked for. The same word twice
 * is one condition, case aside.
 */
export function queueSearchTerms(search: string): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const word of search.split(" ")) {
    const key = word.toLowerCase();
    if (!word || seen.has(key)) continue;
    seen.add(key);
    terms.push(word);
    if (terms.length === SEARCH_MAX_TERMS) break;
  }
  return terms;
}

/** The request statuses each stage holds; everything, for `all`. */
export const REQUEST_STAGE_STATUSES: Record<
  QueueStage,
  RequestStatus[] | undefined
> = {
  todo: ["requested"],
  doing: ["accepted"],
  later: ["postponed"],
  done: ["available", "rejected", "removed"],
  all: undefined,
};

/** The report statuses each stage holds; everything, for `all`. */
export const REPORT_STAGE_STATUSES: Record<
  ReportQueueStage,
  ReportStatus[] | undefined
> = {
  todo: ["open"],
  doing: ["acknowledged", "in_progress"],
  done: ["resolved", "rejected", "duplicate"],
  all: undefined,
};

/** One count per stage of a queue, for the tabs above it. */
export async function countByStage<S extends QueueStage>(
  stages: readonly S[],
  count: (stage: S) => Promise<number>,
): Promise<Record<S, number>> {
  const counts = await Promise.all(stages.map(count));
  return Object.fromEntries(
    stages.map((stage, index) => [stage, counts[index] ?? 0]),
  ) as Record<S, number>;
}

/** The comparison `QueueOrder` stands for, for rows merged from two tables. */
export function compareQueueRows(
  order: QueueOrder,
): (left: QueueRow, right: QueueRow) => number {
  const newestFirst = order === "recent" ? -1 : 1;
  const byTitle = order === "title" ? 1 : order === "title-desc" ? -1 : 0;
  return (left, right) =>
    (order === "wanted" ? right.waiting - left.waiting : 0) ||
    (byTitle &&
      byTitle *
        compareKeys(sortKey(left.media.title), sortKey(right.media.title))) ||
    newestFirst * (left.createdAt.getTime() - right.createdAt.getTime());
}

type QueueRow = { waiting: number; createdAt: Date; media: { title: string } };

const compareKeys = (left: string, right: string) =>
  left < right ? -1 : left > right ? 1 : 0;

/**
 * What a row of the request queue is, for a move made on several at once.
 *
 * The queue interleaves two tables: a title asked for is a request, a season
 * or an episode asked for is filed as a report. The id alone does not say
 * which, so it travels with its kind.
 */
export type QueueItemKind = "request" | "ask";

/**
 * The moves the queue offers on a selection.
 *
 * The ones that mean the same thing on both sides of the queue: taking the ask
 * in hand, turning it down, putting it back. What needs a look at the row
 * itself (a duplicate, a report closed by hand) stays on the row. Putting off
 * until there is room is the one move a side lacks: a title is put off, a
 * season asked for is not, so an ask never offers it.
 */
export const BULK_MOVES = ["accept", "postpone", "reject", "reopen"] as const;
export type BulkMove = (typeof BULK_MOVES)[number];

const BULK_TARGETS = {
  request: {
    accept: "accepted",
    postpone: "postponed",
    reject: "rejected",
    reopen: "requested",
  },
  ask: {
    accept: "acknowledged",
    postpone: null,
    reject: "rejected",
    reopen: "open",
  },
} as const satisfies {
  request: Record<BulkMove, RequestStatus>;
  ask: Record<BulkMove, ReportStatus | null>;
};

/** The status a move sends a request to. */
export function bulkRequestTarget(move: BulkMove): RequestStatus {
  return BULK_TARGETS.request[move];
}

/** The status a move sends an ask to, or null when an ask cannot take it. */
export function bulkAskTarget(move: BulkMove): ReportStatus | null {
  return BULK_TARGETS.ask[move];
}

/**
 * The moves a selection is offered, with how many of its rows each applies to.
 *
 * A move shows as soon as one ticked row can take it, and only those rows are
 * sent: in the "all" stage a selection mixes new asks with settled ones, and
 * offering nothing because one row is closed would make the selection useless
 * exactly where it is widest.
 */
export function bulkMovesFor(
  items: readonly { moves: readonly BulkMove[] }[],
): { move: BulkMove; count: number }[] {
  return BULK_MOVES.map((move) => ({
    move,
    count: items.filter((item) => item.moves.includes(move)).length,
  })).filter(({ count }) => count > 0);
}
