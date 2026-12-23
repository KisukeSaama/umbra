import Link from "@/components/link";
import type { ReactNode } from "react";

import { ArrowDownIcon, ArrowUpIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/** Which way a column is being read, when it is the one in charge. */
export type SortDirection = "ascending" | "descending";

/**
 * The name of a column that sorts by it.
 *
 * A plain link, so a sorted list is an address like a filtered one. The arrow
 * is only there on the column in charge; its room is always kept, so pressing
 * one never moves the others.
 */
export function SortLink({
  href,
  direction,
  children,
}: {
  href: string;
  direction: SortDirection | null;
  children: ReactNode;
}) {
  const Arrow = direction === "descending" ? ArrowDownIcon : ArrowUpIcon;
  return (
    <Link
      href={href}
      scroll={false}
      className={cn(
        "hover:text-foreground focus-visible:ring-ring inline-flex items-center gap-1 rounded-sm whitespace-nowrap outline-none focus-visible:ring-3",
        direction && "text-foreground font-medium",
      )}
    >
      {children}
      <Arrow
        aria-hidden
        className={cn("size-3 shrink-0", !direction && "invisible")}
      />
    </Link>
  );
}
