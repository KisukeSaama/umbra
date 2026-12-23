"use client";

import Link from "next/link";

import { SearchSiteButtons } from "@/components/admin/search-site-buttons";
import { useMove, type Move } from "@/components/admin/use-move";
import { ExternalLinkIcon, MoreIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslator } from "@/lib/i18n/client";
import type { SearchLink } from "@/lib/search-sites";
import { cn } from "@/lib/utils";

/** A move with a button of its own, which may say less on a phone. */
export type RowMove = Move & { label: string; short?: string };

/** What a row offers, as data: the row itself stays a server component. */
export type RowActionsProps = {
  /** Names the row for a reader who only hears "more actions". */
  title: string;
  /** Waiting on a yes, a later or a no: three places that never move. */
  decide?: { accept: RowMove; hold?: RowMove; refuse?: RowMove };
  /** Already decided: the move that closes it, when nothing else will. */
  close?: RowMove;
  /** Where to fetch it from. */
  links?: SearchLink[];
  /** Everything else, one press away. */
  menu?: RowMove[];
  /** The page where the row is worked in detail. */
  open?: { href: string; label: string };
  /**
   * In a table, where the columns carry the row: each move says its short name
   * and a search site is its name alone.
   */
  dense?: boolean;
};

/** The size of a button in a row, whichever list the row is in. */
export const ROW_BUTTON = "h-10 rounded-lg pointer-coarse:h-11";

/**
 * The buttons of one row, in places that never move.
 *
 * A queue is cleared by pressing the same spot again and again, so each move
 * has its column whatever the row is about, and a move the row does not offer
 * leaves its place empty rather than sliding the next one under the finger.
 *
 * A row waiting on a decision shows the three answers; one already decided
 * shows where to look for it. What is left goes behind the last button, so the
 * right edge reads the same from one row to the next.
 */
export function RowActions({
  title,
  decide,
  close,
  links = [],
  menu = [],
  open,
  dense = false,
}: RowActionsProps) {
  const { anchor, busy, start, dialog } = useMove();

  const button = (
    move: RowMove | undefined,
    variant: "default" | "secondary" | "ghost",
    first = false,
  ) =>
    move ? (
      <Button
        size="sm"
        variant={variant}
        disabled={busy}
        data-row-first={first || undefined}
        aria-label={dense && move.short ? move.label : undefined}
        title={dense && move.short ? move.label : undefined}
        className={cn(ROW_BUTTON, "w-full px-1.5", !decide && "max-sm:px-3")}
        onClick={() => start(move)}
      >
        {dense ? (
          (move.short ?? move.label)
        ) : move.short ? (
          <>
            <span className="sm:hidden">{move.short}</span>
            <span className="hidden sm:inline">{move.label}</span>
          </>
        ) : (
          move.label
        )}
      </Button>
    ) : (
      <span aria-hidden />
    );

  return (
    <div
      ref={anchor}
      className={cn(
        "gap-2",
        decide
          ? cn(
              "grid grid-cols-[1.25fr_1fr_1fr_2.75rem] items-center",
              dense
                ? "sm:grid-cols-[6rem_6rem_5.5rem_2.5rem] sm:gap-1.5 sm:pointer-coarse:grid-cols-[6rem_6rem_5.5rem_2.75rem]"
                : "sm:grid-cols-[8rem_9.5rem_6rem_2.75rem]",
            )
          : cn(
              "flex items-center",
              dense ? "sm:justify-end sm:gap-1.5" : "xl:justify-end",
            ),
      )}
    >
      {decide ? (
        <>
          {button(decide.accept, "default", true)}
          {button(decide.hold, "ghost")}
          {button(decide.refuse, "ghost")}
        </>
      ) : (
        <>
          {close ? (
            <div className={cn("shrink-0", dense ? "sm:w-28" : "sm:w-36")}>
              {button(close, "secondary", true)}
            </div>
          ) : null}
          {links.length > 0 ? (
            <SearchSiteButtons
              links={links}
              className={cn("min-w-0 flex-1 sm:flex-none", "sm:w-40")}
            />
          ) : null}
        </>
      )}
      <div
        className={cn(
          "flex w-11 shrink-0 justify-end not-sm:ml-auto",
          dense && "sm:w-10 sm:pointer-coarse:w-11",
        )}
      >
        <RowMenu
          title={title}
          links={decide ? links : []}
          menu={menu}
          open={open}
          busy={busy}
          start={start}
        />
      </div>
      {dialog}
    </div>
  );
}

/** Everything a row can do besides its buttons, behind the last one. */
export function RowMenu({
  title,
  links = [],
  menu = [],
  open,
  busy = false,
  start,
}: Pick<RowActionsProps, "title" | "links" | "menu" | "open"> & {
  busy?: boolean;
  start: (move: Move) => void;
}) {
  const t = useTranslator();
  if (menu.length + links.length + (open ? 1 : 0) === 0)
    return <span aria-hidden />;

  return (
    <DropdownMenu>
      <MoreTrigger title={title} disabled={busy} />
      <DropdownMenuContent align="end" className="w-64">
        {links.map((link) => (
          <DropdownMenuItem
            key={link.id}
            className={MENU_ITEM}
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
        {links.length > 0 && menu.length > 0 ? <DropdownMenuSeparator /> : null}
        {open ? (
          <DropdownMenuItem
            className={MENU_ITEM}
            render={<Link href={open.href} />}
          >
            {open.label}
          </DropdownMenuItem>
        ) : null}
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
  );
}

/** The last button of every row, which opens the rest of what it can do. */
export function MoreTrigger({
  title,
  disabled,
}: {
  /** Names the row for a reader who only hears "more actions". */
  title: string;
  disabled?: boolean;
}) {
  const t = useTranslator();
  return (
    <DropdownMenuTrigger
      render={
        <Button
          size="icon-lg"
          variant="ghost"
          disabled={disabled}
          aria-label={t("admin.row.more", { title })}
          className="ml-auto bg-transparent inset-ring-0 pointer-coarse:size-11"
        />
      }
    >
      <MoreIcon className="size-5" />
    </DropdownMenuTrigger>
  );
}

export const MENU_ITEM = "px-2.5 py-1.5 pointer-coarse:min-h-11";
