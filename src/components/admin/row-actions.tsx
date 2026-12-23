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
  /** Nothing but the menu: it takes the corner of the row on a narrow screen. */
  bare?: boolean;
};

const TOUCH = "pointer-coarse:h-11";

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
  bare = false,
}: RowActionsProps) {
  const t = useTranslator();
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
        className={cn(TOUCH, "w-full px-1.5", !decide && "max-sm:px-3")}
        onClick={() => start(move)}
      >
        {move.short ? (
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

  const listed = decide ? links : [];
  const more =
    menu.length + listed.length + (open ? 1 : 0) > 0 ? (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              size="icon-sm"
              variant="ghost"
              disabled={busy}
              aria-label={t("admin.row.more", { title })}
              className="ml-auto bg-transparent inset-ring-0 pointer-coarse:size-11"
            />
          }
        >
          <MoreIcon className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          {listed.map((link) => (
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
          {listed.length > 0 && menu.length > 0 ? (
            <DropdownMenuSeparator />
          ) : null}
          {open ? (
            <DropdownMenuItem
              className={ITEM}
              render={<Link href={open.href} />}
            >
              {open.label}
            </DropdownMenuItem>
          ) : null}
          {menu.map((move) => (
            <DropdownMenuItem
              key={move.label}
              className={ITEM}
              variant={move.confirm ? "destructive" : "default"}
              onClick={() => start(move)}
            >
              {move.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    ) : (
      <span aria-hidden />
    );

  return (
    <div
      ref={anchor}
      className={cn(
        "gap-2",
        decide
          ? "grid grid-cols-[1.25fr_1fr_1fr_2.75rem] items-center sm:grid-cols-[8rem_9.5rem_6rem_2.75rem]"
          : "flex items-center xl:justify-end",
        bare &&
          "max-xl:absolute max-xl:top-2.5 max-xl:right-2 sm:max-xl:right-3",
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
            <div className="shrink-0 sm:w-36">
              {button(close, "secondary", true)}
            </div>
          ) : null}
          {links.length > 0 ? (
            <SearchSiteButtons
              links={links}
              brief={close !== undefined}
              className="min-w-0 flex-1 sm:w-60 sm:flex-none"
            />
          ) : null}
        </>
      )}
      <div className="flex w-11 shrink-0 justify-end not-sm:ml-auto">
        {more}
      </div>
      {dialog}
    </div>
  );
}

const ITEM = "px-2.5 py-1.5 pointer-coarse:min-h-11";
