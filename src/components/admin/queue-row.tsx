import Link from "next/link";
import type { ReactNode } from "react";

import {
  RowActions,
  type RowActionsProps,
} from "@/components/admin/row-actions";
import { Poster } from "@/components/poster";
import type { MediaKind } from "@/lib/providers/metadata";
import { cn } from "@/lib/utils";

/**
 * The surface a queue is drawn on: one sheet, rows divided by hairlines.
 *
 * A card per row is twenty rings on a screen, each as heavy as the next, and a
 * long queue reads as a wall. One surface with dividers reads as a list, which
 * is what it is.
 *
 * `plain` lays the rows on the page itself, for the work that only waits to be
 * done beside the sheet that waits for an answer.
 */
export function QueueList({
  plain = false,
  children,
}: {
  plain?: boolean;
  children: ReactNode;
}) {
  return (
    <ul
      className={cn(
        "divide-border/70 divide-y",
        plain
          ? "border-border/70 border-y"
          : "bg-card ring-foreground/10 overflow-hidden rounded-xl ring-1",
      )}
    >
      {children}
    </ul>
  );
}

/**
 * One row of an administration queue, whichever table it came from.
 *
 * What the row is about on the left, what can be done with it on the right, so
 * the buttons of every row line up in one column the eye runs down instead of
 * sitting under titles of every length. Where there is no room for two columns
 * the buttons take the width under the text, in the same places on every row.
 */
export function QueueRow({
  select,
  media,
  facts,
  badge,
  detail,
  meta,
  note,
  actions,
}: {
  /**
   * The row's box in a queue worked several rows at a time. The row is lit
   * while it is ticked, read from the box itself so the row stays a server
   * component.
   */
  select?: ReactNode;
  media: {
    kind: MediaKind;
    providerId: string;
    title: string;
    posterUrl: string | null;
  };
  /** What kind of title, its year, or the place pointed at. */
  facts?: ReactNode;
  badge?: ReactNode;
  /** What was asked or reported, when the title alone does not say it. */
  detail?: ReactNode;
  /** Who is waiting, and since when. */
  meta: ReactNode;
  /** The word left for the members, if any. */
  note?: string | null;
  actions: Omit<RowActionsProps, "title" | "bare">;
}) {
  const href = `/title/${media.kind}/${media.providerId}`;
  // With nothing but the menu to offer, the row keeps its corner for it rather
  // than a line of its own under the text.
  const bare = !actions.decide && !actions.close && !actions.links?.length;
  return (
    <li className="has-[[data-queue-select]:checked]:bg-primary/5 grid grid-cols-[minmax(0,1fr)] items-center gap-x-6 gap-y-3 px-4 py-3.5 transition-[background-color,opacity] duration-200 data-leaving:opacity-40 relative sm:px-5 xl:grid-cols-[minmax(0,1fr)_auto]">
      <div
        className={cn(
          "flex min-w-0 items-center gap-4",
          bare && "max-xl:pr-11",
        )}
      >
        {select}
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden
          className="w-12 shrink-0 self-start"
        >
          <Poster
            src={media.posterUrl}
            alt={media.title}
            captioned
            sizes="3rem"
            className="rounded-md"
          />
        </Link>

        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="line-clamp-2 text-base leading-snug">
            <Link
              href={href}
              className="focus-visible:ring-ring/50 rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3"
            >
              {media.title}
            </Link>
            {facts ? (
              <span className="text-muted-foreground mr-1 ml-2 text-sm">
                {facts}
              </span>
            ) : null}
            {badge ? " " : null}
            {badge ? (
              <span className="inline-block align-middle">{badge}</span>
            ) : null}
          </p>
          {detail ? <p className="text-sm">{detail}</p> : null}
          <p className="text-muted-foreground text-sm">{meta}</p>
          {note ? (
            <p className="border-border text-muted-foreground mt-1.5! max-w-[62ch] border-l pl-3 text-sm text-pretty">
              {note}
            </p>
          ) : null}
        </div>
      </div>

      <RowActions title={media.title} {...actions} bare={bare} />
    </li>
  );
}
