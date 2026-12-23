"use client";

import { useState } from "react";

import {
  MENU_ITEM,
  MoreTrigger,
  ROW_BUTTON,
  type RowMove,
} from "@/components/admin/row-actions";
import { useMove } from "@/components/admin/use-move";
import { ChevronDownIcon, ExternalLinkIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

/** One thing to look for, on every site that can. */
export type Aim = { code: string; links: SearchLink[] };

export type MissingEpisode = {
  code: string;
  /** Its title and when it aired. */
  words: string;
  links: SearchLink[];
  moves: RowMove[];
};

/** What a menu can hold before it is a list to scroll through. */
const AIMS_SHOWN = 8;

/**
 * What can be done about a show.
 *
 * Looking for what is missing is the button, always at the same place; what is
 * missing after that is beside it. The rest is behind "...": the episodes to
 * settle by hand, the pause and the removal.
 */
export function ShowActions({
  title,
  facts,
  aims,
  missing,
  menu,
}: {
  title: string;
  /** Where the show came from, and when its calendar was last read. */
  facts: string;
  aims: Aim[];
  missing: MissingEpisode[];
  menu: RowMove[];
}) {
  const t = useTranslator();
  const { anchor, busy, start, dialog } = useMove();
  const [listing, setListing] = useState(false);
  const [only] = missing.length === 1 ? missing : [];

  return (
    <div
      ref={anchor}
      className="flex items-center gap-2 max-sm:col-span-full sm:justify-end"
    >
      {aims.length > 0 ? <SearchButton aims={aims} /> : null}

      <div className="flex w-11 shrink-0 justify-end max-sm:absolute max-sm:top-2.5 max-sm:right-0">
        <DropdownMenu>
          <MoreTrigger title={title} disabled={busy} />
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel className="px-2.5 py-1.5 font-normal">
              {facts}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {only
              ? only.moves.map((move) => (
                  <DropdownMenuItem
                    key={move.label}
                    className={MENU_ITEM}
                    onClick={() => start(move)}
                  >
                    {only.code} : {move.label}
                  </DropdownMenuItem>
                ))
              : null}
            {missing.length > 1 ? (
              <DropdownMenuItem
                className={MENU_ITEM}
                onClick={() => setListing(true)}
              >
                {t("admin.series.settle", { count: missing.length })}
              </DropdownMenuItem>
            ) : null}
            {missing.length > 0 ? <DropdownMenuSeparator /> : null}
            {menu.map((move) => (
              <DropdownMenuItem
                key={move.label}
                className={MENU_ITEM}
                variant={move.confirm ? "destructive" : "default"}
                onClick={() => start(move)}
              >
                {move.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Closes itself with the last of them. */}
      <Dialog
        open={listing && missing.length > 0}
        onOpenChange={(open) => setListing(open)}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader className="pr-8">
            <DialogTitle>
              {title} · {t("admin.series.missing", { count: missing.length })}
            </DialogTitle>
          </DialogHeader>
          <ul className="divide-border/70 -my-1 divide-y">
            {missing.map((episode) => (
              <MissingLine key={episode.code} episode={episode} />
            ))}
          </ul>
        </DialogContent>
      </Dialog>
      {dialog}
    </div>
  );
}

/** The first thing to look for, and behind the arrow every other one. */
function SearchButton({ aims }: { aims: Aim[] }) {
  const t = useTranslator();
  const [{ code, links }, ...rest] = aims;
  const [first, ...others] = links;
  if (!first) return null;

  const item = (link: SearchLink, label: string) => (
    <DropdownMenuItem
      key={`${label}:${link.id}`}
      className={MENU_ITEM}
      render={<a href={link.url} target="_blank" rel="noopener noreferrer" />}
    >
      <ExternalLinkIcon />
      <span className="truncate">{label}</span>
    </DropdownMenuItem>
  );

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1 sm:w-52 sm:flex-none">
      <Button
        size="sm"
        variant="outline"
        data-row-first
        title={`${t("admin.searchSites.searchOn", { name: first.name })} · ${code}`}
        className={cn(ROW_BUTTON, "min-w-0 flex-1")}
        render={
          <a href={first.url} target="_blank" rel="noopener noreferrer" />
        }
      >
        {t("admin.row.search")} <span className="font-mono">{code}</span>
        <ExternalLinkIcon />
      </Button>
      {others.length + rest.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                size="icon-sm"
                variant="outline"
                aria-label={t("admin.series.searchMore")}
                className="size-10 rounded-lg pointer-coarse:size-11"
              />
            }
          >
            <ChevronDownIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            {others.length > 0 ? (
              <DropdownMenuLabel className="px-2.5">{code}</DropdownMenuLabel>
            ) : null}
            {others.map((link) =>
              item(link, t("admin.searchSites.searchOn", { name: link.name })),
            )}
            {rest.length > 0 ? (
              <DropdownMenuLabel
                className={cn("px-2.5", others.length > 0 && "mt-1.5")}
              >
                {t("admin.searchSites.searchOn", { name: first.name })}
              </DropdownMenuLabel>
            ) : null}
            {rest
              .slice(0, AIMS_SHOWN)
              .map((aim) =>
                aim.links[0] ? item(aim.links[0], aim.code) : null,
              )}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}

/** One missing episode in the list: found elsewhere, or let go. */
function MissingLine({ episode }: { episode: MissingEpisode }) {
  const t = useTranslator();
  const { anchor, busy, start, dialog } = useMove();
  const [link] = episode.links;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 transition-opacity data-leaving:opacity-40">
      <p className="min-w-40 flex-1">
        <span className="font-mono text-sm">{episode.code}</span>
        <span className="text-muted-foreground block truncate text-sm">
          {episode.words}
        </span>
      </p>
      <div ref={anchor} className="flex items-center gap-1.5">
        {link ? (
          <Button
            size="icon-sm"
            variant="outline"
            title={t("admin.searchSites.searchOn", { name: link.name })}
            aria-label={`${episode.code} : ${t("admin.searchSites.searchOn", { name: link.name })}`}
            className="size-10 rounded-lg pointer-coarse:size-11"
            render={
              <a href={link.url} target="_blank" rel="noopener noreferrer" />
            }
          >
            <ExternalLinkIcon />
          </Button>
        ) : null}
        {episode.moves.map((move) => (
          <Button
            key={move.label}
            size="sm"
            variant="ghost"
            disabled={busy}
            className={ROW_BUTTON}
            onClick={() => start(move)}
          >
            {move.label}
          </Button>
        ))}
      </div>
      {dialog}
    </li>
  );
}
