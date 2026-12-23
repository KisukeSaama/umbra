import Link from "@/components/link";

import { ChevronRightIcon } from "@/components/icons";

/**
 * The way from a sheet of the home page to the whole of what it shows.
 *
 * Quieter than anything the sheet says, and ending on the chevron of the rows
 * that lead somewhere: an underlined word in a corner reads as a leftover. The
 * margins give it a finger's height without moving the heading beside it.
 */
export function SeeAll({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring -my-3 -mr-1.5 flex h-11 shrink-0 items-center gap-1 rounded-md px-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3"
    >
      {label}
      <ChevronRightIcon className="size-3.5" aria-hidden />
    </Link>
  );
}
