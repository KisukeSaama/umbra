"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import {
  ROW_BUTTON,
  RowMenu,
  type RowActionsProps,
  type RowMove,
} from "@/components/admin/row-actions";
import { useMove } from "@/components/admin/use-move";
import { CheckIcon, ExternalLinkIcon, NoteIcon } from "@/components/icons";
import { Poster } from "@/components/poster";
import { Button } from "@/components/ui/button";
import { useTranslator } from "@/lib/i18n/client";
import type { MediaKind } from "@/lib/providers/metadata";
import type { SearchLink } from "@/lib/search-sites";
import { cn } from "@/lib/utils";

/**
 * What is already decided and only waits to be done: gone and fetched, or put
 * right.
 *
 * Nothing is weighed here any more, so a row says what, for whom and since
 * when, and has one button, the thing to do about it, always in the same
 * column. Everything else is in its menu.
 */
export function Errands({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-border/70 border-border/70 divide-y border-y">
      {children}
    </ul>
  );
}

export function Errand({
  media,
  lead,
  what,
  who,
  when,
  note,
  close,
  links = [],
  menu,
  open,
}: {
  media: {
    kind: MediaKind;
    providerId: string;
    title: string;
    posterUrl: string | null;
  };
  /** What is wrong, when that comes before the title. */
  lead?: string;
  what?: ReactNode;
  who?: ReactNode;
  when?: ReactNode;
  note?: string | null;
  /** Its button, where the work ends here and not on a search page. */
  close?: RowMove;
  links?: SearchLink[];
  menu?: RowActionsProps["menu"];
  open?: RowActionsProps["open"];
}) {
  const t = useTranslator();
  const { anchor, busy, start, dialog } = useMove();
  const [first, ...others] = links;
  const title = (
    <Link
      href={`/title/${media.kind}/${media.providerId}`}
      className="focus-visible:ring-ring/50 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3"
    >
      {media.title}
    </Link>
  );

  return (
    <li className="grid min-h-18 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 py-2.5 transition-opacity duration-200 data-leaving:opacity-40">
      <Poster
        src={media.posterUrl}
        alt={media.title}
        captioned
        sizes="2.5rem"
        className="rounded-md"
      />
      <div className="min-w-0">
        <p className="line-clamp-2 text-base leading-snug font-medium">
          {lead ?? title}
        </p>
        <p className="text-muted-foreground line-clamp-2 text-sm">
          {lead ? <span className="text-foreground">{title}</span> : null}
          {lead && what ? " · " : null}
          {what}
          {what && when ? " · " : null}
          {when ? <span className="whitespace-nowrap">{when}</span> : null}
        </p>
        <p className="text-muted-foreground flex min-w-0 text-sm">
          {/* The name has the line to itself: two of them often start alike. */}
          {who ? <span className="truncate">{who}</span> : null}
          {note ? (
            <span
              title={note}
              role="img"
              aria-label={note}
              className="ml-1.5 shrink-0"
            >
              <NoteIcon className="inline size-3.5" aria-hidden />
            </span>
          ) : null}
        </p>
      </div>
      <div ref={anchor} className="flex items-center gap-0.5">
        {close ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            data-row-first
            title={close.label as string}
            className={BUTTON}
            onClick={() => start(close)}
          >
            <CheckIcon />
            {close.short ?? close.label}
          </Button>
        ) : first ? (
          <Button
            size="sm"
            variant="secondary"
            data-row-first
            title={t("admin.searchSites.searchOn", { name: first.name })}
            className={BUTTON}
            render={
              <a
                href={first.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${media.title} : ${t("admin.searchSites.searchOn", { name: first.name })}`}
              />
            }
          >
            {t("admin.row.search")}
            <ExternalLinkIcon className="hidden 2xl:block" />
          </Button>
        ) : null}
        <div className="w-10 pointer-coarse:w-11">
          <RowMenu
            title={media.title}
            links={close ? links : others}
            menu={menu}
            open={open}
            busy={busy}
            start={start}
          />
        </div>
      </div>
      {dialog}
    </li>
  );
}

const BUTTON = cn(ROW_BUTTON, "px-3.5");
