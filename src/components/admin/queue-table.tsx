import Link from "@/components/link";
import type { ReactNode } from "react";

import { PINNED_HEAD } from "@/components/admin/filters";
import {
  RowActions,
  type RowActionsProps,
} from "@/components/admin/row-actions";
import { since } from "@/components/admin/since";
import { SortLink, type SortDirection } from "@/components/admin/sort-link";
import { WaitingList } from "@/components/admin/waiting-list";
import { NoteIcon } from "@/components/icons";
import { Poster } from "@/components/poster";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import type { MediaKind } from "@/lib/providers/metadata";
import {
  defaultQueueOrder,
  type QueueOrder,
  type QueueStage,
} from "@/lib/queue";
import { cn } from "@/lib/utils";

/** The poster and the buttons at either end, what the queue is about between. */
const COLUMNS = {
  requests:
    "xl:grid-cols-[max-content_minmax(0,1fr)_minmax(0,0.8fr)_max-content_max-content]",
  weighed:
    "xl:grid-cols-[max-content_minmax(0,1fr)_minmax(0,0.8fr)_max-content_max-content_max-content]",
  reports:
    "xl:grid-cols-[max-content_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)_max-content_max-content]",
};

/** The name of a column, and how pressing it sorts, when it does. */
type Head =
  string | { name: string; href: string; direction: SortDirection | null };

/**
 * The columns of a queue that sort it: the title from either end, the most
 * wanted under who is waiting, the date under since when. A last press gives
 * back the order the stage opens on.
 */
export function queueHeads(
  names: { title: string; waiting: string; since: string },
  order: QueueOrder,
  stage: QueueStage,
  href: (order: QueueOrder) => string,
): { title: Head; waiting: Head; since: Head } {
  const usual = defaultQueueOrder(stage);
  return {
    title: {
      name: names.title,
      href: href(
        order === "title"
          ? "title-desc"
          : order === "title-desc"
            ? usual
            : "title",
      ),
      direction:
        order === "title"
          ? "ascending"
          : order === "title-desc"
            ? "descending"
            : null,
    },
    waiting: {
      name: names.waiting,
      href: href(order === "wanted" ? usual : "wanted"),
      direction: order === "wanted" ? "descending" : null,
    },
    since: {
      name: names.since,
      href: href(
        order === "oldest" ? "recent" : order === "recent" ? "oldest" : usual,
      ),
      direction:
        order === "oldest"
          ? "ascending"
          : order === "recent"
            ? "descending"
            : null,
    },
  };
}

function ColumnHead({ head, className }: { head: Head; className?: string }) {
  if (typeof head === "string")
    return (
      <span role="columnheader" className={className}>
        {head}
      </span>
    );
  return (
    <span
      role="columnheader"
      aria-sort={head.direction ?? undefined}
      className={className}
    >
      <SortLink href={head.href} direction={head.direction}>
        {head.name}
      </SortLink>
    </span>
  );
}

/**
 * A queue read in columns.
 *
 * On a wide screen every fact has its column, named once at the top, so twenty
 * rows are compared by running the eye down one of them: who has waited
 * longest, what weighs most. The rows share the grid of the table, which is
 * what lines them up whatever is in them. Where there is no room for columns
 * the same facts fold into one line under the title, and on a phone the
 * buttons take the width below.
 *
 * The names stay on screen with the rows, under the bar that sorts them: see
 * `PinnedBar`.
 */
export function QueueTable({
  columns,
  heads,
  selectPage,
  children,
}: {
  columns: keyof typeof COLUMNS;
  /** The names of the columns between the poster and the buttons. */
  heads: [main: Head, ...facts: Head[]];
  /** The box that ticks the page, over the boxes of the rows. */
  selectPage?: ReactNode;
  children: ReactNode;
}) {
  const [main, ...facts] = heads;
  return (
    <div
      role="table"
      className={cn(
        "grid gap-x-5 max-xl:grid-cols-[minmax(0,1fr)]",
        COLUMNS[columns],
      )}
    >
      <div
        role="row"
        className={cn(
          "text-muted-foreground border-border/70 col-span-full hidden grid-cols-subgrid items-center border-b py-2.5 text-sm xl:grid",
          PINNED_HEAD,
        )}
      >
        <span className="flex min-h-5 items-center">{selectPage}</span>
        <ColumnHead head={main} />
        {facts.map((head, index) => (
          <ColumnHead
            key={index}
            head={head}
            className={cn(
              columns === "weighed" &&
                index === facts.length - 1 &&
                "text-right",
            )}
          />
        ))}
        <span aria-hidden />
      </div>
      <ul
        role="rowgroup"
        className="divide-border/70 max-xl:border-border/70 col-span-full grid grid-cols-subgrid divide-y max-xl:border-t border-border/70 border-b"
      >
        {children}
      </ul>
    </div>
  );
}

/** One row of a queue, its facts in the order of the columns above them. */
export function QueueTableRow({
  select,
  media,
  main,
  facts,
  waiting,
  createdAt,
  size,
  note,
  actions,
}: {
  select?: ReactNode;
  media: {
    kind: MediaKind;
    providerId: string;
    title: string;
    posterUrl: string | null;
  };
  /** What the row is worked for, and the line under it. */
  main: ReactNode;
  /** A column of its own between the main one and who is waiting. */
  facts?: ReactNode;
  /** By name, the first being whoever came first. */
  waiting: string[];
  createdAt: Date;
  /** The estimated size, already spelled, and nothing when nobody can say. */
  size?: string | null;
  /** The word left for the members, if any. */
  note?: string | null;
  actions: Omit<RowActionsProps, "title" | "dense">;
}) {
  const { locale } = useI18n();
  // Closed, a row has its menu and nothing else: on a phone it takes the corner
  // rather than a line of its own under the text.
  const bare = !actions.decide && !actions.close && !actions.links?.length;

  return (
    <li
      role="row"
      className="has-[[data-queue-select]:checked]:bg-primary/5 night:has-[[data-queue-select]:checked]:bg-foreground/6 col-span-full grid grid-cols-[max-content_minmax(0,1fr)] items-center gap-x-4 py-3.5 transition-[background-color,opacity] duration-(--motion-turn) data-leaving:opacity-40 relative sm:grid-cols-[max-content_minmax(0,1fr)_max-content] xl:grid-cols-subgrid xl:gap-x-5 xl:py-2.5"
    >
      <div
        role="cell"
        className={cn(
          "row-span-3 flex items-center gap-3.5 self-start",
          note ? "xl:row-span-2" : "xl:row-span-1 xl:self-center",
        )}
      >
        {select}
        <Link
          href={titleHref(media)}
          tabIndex={-1}
          aria-hidden
          className="w-10 shrink-0"
        >
          <Poster
            src={media.posterUrl}
            alt={media.title}
            captioned
            sizes="2.5rem"
            className="rounded-md"
          />
        </Link>
      </div>

      <div role="cell" className={cn("min-w-0", bare && "max-sm:pr-11")}>
        {main}
      </div>

      {/* One line under the title until there are columns to give each its own. */}
      <div className="text-muted-foreground col-start-2 flex min-w-0 flex-wrap text-sm max-xl:[&>*:not(:last-child)]:after:px-1.5 max-xl:[&>*:not(:last-child)]:after:content-['·'] xl:contents">
        {facts}
        <span
          role="cell"
          className={cn("min-w-0", waiting.length === 0 && "max-xl:hidden")}
        >
          <WaitingList names={waiting} title={media.title} brief />
        </span>
        <span role="cell" className="whitespace-nowrap">
          <time
            dateTime={createdAt.toISOString()}
            title={formatDate(createdAt, locale)}
          >
            {since(createdAt, locale)}
          </time>
        </span>
        {size ? (
          <span
            role="cell"
            className="text-foreground whitespace-nowrap tabular-nums xl:text-right"
          >
            {size}
          </span>
        ) : null}
      </div>

      {note ? (
        <p className="text-muted-foreground col-start-2 mt-1 flex min-w-0 gap-1.5 text-sm xl:col-end-[-2] xl:row-start-2">
          <NoteIcon className="mt-1 size-3.5 shrink-0" aria-hidden />
          <span className="max-w-[85ch] text-pretty">{note}</span>
        </p>
      ) : null}

      <div
        role="cell"
        className={cn(
          bare
            ? "max-sm:absolute max-sm:top-2 max-sm:right-0"
            : "max-sm:col-span-full max-sm:mt-3",
          "sm:col-start-3 sm:row-span-3 sm:row-start-1 xl:col-start-[-2]",
          note ? "xl:row-span-2" : "xl:row-span-1",
        )}
      >
        <RowActions title={media.title} {...actions} dense />
      </div>
    </li>
  );
}

/** The name of a title on its row, leading to its page. */
export function TitleLink({
  media,
  className,
}: {
  media: { kind: MediaKind; providerId: string; title: string };
  className?: string;
}) {
  return (
    <Link
      href={titleHref(media)}
      className={cn(
        "focus-visible:ring-ring rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 pointer-coarse:-my-1.5 pointer-coarse:inline-block pointer-coarse:py-1.5",
        className,
      )}
    >
      {media.title}
    </Link>
  );
}

export function titleHref(media: { kind: MediaKind; providerId: string }) {
  return `/title/${media.kind}/${media.providerId}`;
}
