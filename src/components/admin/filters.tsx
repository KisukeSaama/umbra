import Link from "@/components/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * One choice out of a few, all of them in sight: the stages of a queue, the
 * states of a series, the order of the disk.
 *
 * The chosen one is ink, as the section lit in the header is, so what a list is
 * cut by is seen before the list is. On a phone each option is a figure over
 * its name, which is what lets five of them share the width: a bar that scrolls
 * sideways hides the very choices it is there to show.
 */
export function Filters({
  label,
  role = "navigation",
  className,
  children,
}: {
  label: string;
  /** A group where the options are buttons, which sort a list in place. */
  role?: "navigation" | "group";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={role}
      aria-label={label}
      className={cn(
        "bg-foreground/5 flex w-full gap-0.5 rounded-xl p-1 sm:w-fit",
        className,
      )}
    >
      {children}
    </div>
  );
}

const OPTION =
  "focus-visible:ring-ring inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-3 max-sm:min-w-0 max-sm:flex-auto max-sm:whitespace-normal max-sm:text-center max-sm:px-1 max-sm:py-1.5 max-sm:text-xs sm:h-9 sm:gap-2 sm:px-3.5 sm:text-sm pointer-coarse:min-h-11";

const optionClass = (active: boolean) =>
  cn(
    OPTION,
    active
      ? "bg-foreground text-background"
      : "text-foreground/80 hover:bg-foreground/7 hover:text-foreground",
  );

export function FilterLink({
  href,
  active,
  count,
  children,
}: {
  href: string;
  active: boolean;
  count: number;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={cn(
        optionClass(active),
        "max-sm:flex-col-reverse max-sm:justify-end",
      )}
    >
      {children}
      <span
        className={cn(
          "max-sm:umbra-heading-3 tabular-nums sm:font-normal",
          active ? "sm:opacity-75" : "sm:text-muted-foreground",
        )}
      >
        {count}
      </span>
    </Link>
  );
}

export function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={optionClass(active)}
    >
      {children}
    </button>
  );
}

/** The names of the columns, pinned under a `PinnedBar` and as wide as it. */
export const PINNED_HEAD =
  "umbra-pinned-head sticky top-[calc(var(--umbra-sticky-top)+var(--umbra-bar,0px))] z-10";

/**
 * What a pinned bar is laid out as. On a phone the search and the tools share
 * one line, and while something is typed the search has that line to itself.
 */
export const BAR =
  "flex flex-wrap items-center gap-x-4 gap-y-3 max-sm:gap-x-2 max-sm:gap-y-2 max-sm:has-[[role=search]:focus-within]:[&>[data-bar-tools]]:hidden";

/** The search of a pinned bar: whatever room the rest leaves, up to a line. */
export const BAR_SEARCH = "ml-auto min-w-24 sm:min-w-40 sm:max-w-80";

/** The height of whatever stands beside the filters. */
export const TOOL = "h-11 rounded-xl px-3.5";
