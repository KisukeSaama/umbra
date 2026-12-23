"use client";

import type { RowMove } from "@/components/admin/row-actions";
import { useMove } from "@/components/admin/use-move";
import { ExternalLinkIcon } from "@/components/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslator } from "@/lib/i18n/client";
import type { SearchLink } from "@/lib/search-sites";
import { cn } from "@/lib/utils";

const ITEM = "px-2.5 py-1.5 pointer-coarse:min-h-11";

/**
 * A missing episode in the strip: press it to deal with that one.
 *
 * The button of the row goes after what is missing first; this is the way to
 * any other, without a list to open and a line to find in it.
 */
export function EpisodeCell({
  number,
  words,
  links,
  moves,
  className,
}: {
  number: number;
  /** Its code, its title, its date and that it is missing. */
  words: string;
  links: SearchLink[];
  moves: RowMove[];
  className?: string;
}) {
  const t = useTranslator();
  const { anchor, busy, start, dialog } = useMove();

  return (
    <div ref={anchor} className="contents">
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={busy}
          title={words}
          aria-label={words}
          className={cn(
            className,
            "hover:bg-primary/85 focus-visible:ring-ring/50 aria-expanded:ring-ring/40 outline-none focus-visible:ring-3 aria-expanded:ring-3",
          )}
        >
          {number}
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64">
          <DropdownMenuLabel className="px-2.5 py-1.5 leading-snug font-normal">
            {words}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {links.map((link) => (
            <DropdownMenuItem
              key={link.id}
              className={ITEM}
              render={
                <a href={link.url} target="_blank" rel="noopener noreferrer" />
              }
            >
              <ExternalLinkIcon />
              <span className="truncate">
                {t("admin.searchSites.searchOn", { name: link.name })}
              </span>
            </DropdownMenuItem>
          ))}
          {links.length > 0 ? <DropdownMenuSeparator /> : null}
          {moves.map((move) => (
            <DropdownMenuItem
              key={move.label}
              className={ITEM}
              onClick={() => start(move)}
            >
              {move.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog}
    </div>
  );
}
