"use client";

import { ChevronDownIcon, ExternalLinkIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { SearchLink } from "@/lib/search-sites";
import { useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * The way from a queue row or a storage folder out to the search pages.
 *
 * One button for the first site, because that is the one the work usually
 * starts on, and the rest a press away rather than a row of eight buttons on
 * every line. Plain links, so a middle click opens a tab like anywhere else,
 * and always a new tab: the queue being worked is not a page to lose.
 *
 * The button says "search" and no more, like every other in the tool: which site
 * comes first is a choice made once, on its own page.
 *
 * Callers hand over ready-to-open addresses. Storage rebuilds them as the
 * current folder or the suggested search title changes.
 */
export function SearchSiteButtons({
  links,
  className,
}: {
  links: SearchLink[];
  /** A width given here is taken by the first site, whatever its name. */
  className?: string;
}) {
  const t = useTranslator();
  if (links.length === 0) return null;

  const [first, ...others] = links;

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Button
        size="sm"
        variant="outline"
        data-row-first
        title={t("admin.searchSites.searchOn", { name: first.name })}
        className={cn(
          "h-10 rounded-lg px-3.5 pointer-coarse:h-11",
          className && "min-w-0 flex-1",
        )}
        render={
          <a
            href={first.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("admin.searchSites.searchOn", { name: first.name })}
          />
        }
      >
        {t("admin.row.search")}
        <ExternalLinkIcon />
      </Button>

      {others.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                size="icon-sm"
                variant="outline"
                aria-label={t("admin.searchSites.others")}
                className="size-10 rounded-lg pointer-coarse:size-11"
              />
            }
          >
            <ChevronDownIcon />
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>
              {t("admin.searchSites.others")}
            </DropdownMenuLabel>
            {others.map((link) => (
              <DropdownMenuItem
                key={link.id}
                render={
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <ExternalLinkIcon />
                <span className="truncate">
                  {t("admin.searchSites.searchOn", { name: link.name })}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}
