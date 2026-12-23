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
 * Callers hand over ready-to-open addresses. Storage rebuilds them as the
 * current folder or the suggested search title changes.
 */
export function SearchSiteButtons({
  links,
  brief = false,
  className,
}: {
  links: SearchLink[];
  /** On a phone, the site's name alone: the row has another button to fit. */
  brief?: boolean;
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
        className={cn(
          className && "min-w-0 flex-1 pointer-coarse:h-11",
          brief && "max-sm:px-1.5",
        )}
        render={
          <a href={first.url} target="_blank" rel="noopener noreferrer" />
        }
      >
        <ExternalLinkIcon className={cn(brief && "hidden sm:block")} />
        {brief ? (
          <span className="truncate sm:hidden">{first.name}</span>
        ) : null}
        <span className={cn("truncate", brief && "hidden sm:inline")}>
          {t("admin.searchSites.searchOn", { name: first.name })}
        </span>
      </Button>

      {others.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                size="icon-sm"
                variant="outline"
                aria-label={t("admin.searchSites.others")}
                className={cn(className && "pointer-coarse:size-11")}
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
