"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { BackLink } from "@/components/back-link";
import { ChevronUpIcon, ExternalLinkIcon } from "@/components/icons";
import { PlexLink } from "@/components/open-plex";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { useTranslator } from "@/lib/i18n/client";

/**
 * The ways out of a title: back to where it was opened from, over to Plex, and
 * up to the top.
 *
 * At rest the way back sits above the title and the way to Plex is the main
 * button under it. Once that has scrolled away, ten seasons down, they come
 * back together as a dock at the bottom of the
 * screen, where a thumb already is. It is the bottom and not the top because
 * the top already belongs to the header and to the season headings that stick
 * under it, and a third sticky band there would eat the screen the episodes
 * need. The dock only appears once the row is gone, so the page never offers
 * the same button twice at once.
 *
 * The dock is drawn on the body and not where the row stands: the row is in an
 * area cut on the slant, and a clip cuts what is fixed inside it too, so the
 * dock went away with the area just as the reader got past it.
 *
 * It steps aside for the footer, whose last lines are the credits TMDB asks
 * for: there is nothing further to scroll, so what it covered stayed covered.
 */
export function TitleDock({
  title,
  plex,
  fallback,
}: {
  title: string;
  plex: { web: string; app: string } | null;
  fallback: string;
}) {
  const t = useTranslator();
  const row = useRef<HTMLDivElement>(null);
  const [docked, setDocked] = useState<boolean | null>(null);

  useEffect(() => {
    const target = row.current;
    if (!target) return;
    const footer = document.querySelector("main + footer");
    let passed = false;
    let ended = false;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === footer) ended = entry.isIntersecting;
        // Docked only when the row has left through the top: a row still below
        // the fold, on a short window, is not a row that is out of reach.
        else passed = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      }
      setDocked(passed && !ended);
    });
    observer.observe(target);
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  const plexLink = (className: string) =>
    plex ? (
      <PlexLink web={plex.web} app={plex.app} className={className}>
        {t("title.openPlex")}
        <ExternalLinkIcon />
      </PlexLink>
    ) : null;

  const dock = (
    <div
      role="toolbar"
      aria-label={t("title.actions")}
      // Hidden rather than removed, so it slides instead of popping, and out
      // of the tab order and the screen reader while it is not there.
      aria-hidden={!docked}
      inert={!docked}
      className={cn(
        "bg-background/80 ring-foreground/10 fixed inset-x-0 z-30 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-1 rounded-full p-1.5 shadow-lg ring-1 backdrop-blur",
        "bottom-[max(1rem,env(safe-area-inset-bottom),calc(var(--umbra-tabbar)+0.75rem))] lg:bottom-6",
        "transition-[opacity,translate] duration-250 ease-(--ease-out-quint) motion-reduce:transition-opacity",
        docked
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-4 opacity-0 motion-reduce:translate-y-0",
      )}
    >
      <BackLink fallback={fallback} className="ml-0 rounded-full" />
      <span
        aria-hidden
        className="text-muted-foreground hidden max-w-56 truncate px-2 text-sm md:block"
      >
        {title}
      </span>
      {plexLink(
        buttonVariants({
          variant: "secondary",
          size: "sm",
          className: "rounded-full",
        }),
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        className="rounded-full"
        aria-label={t("common.backToTop")}
        onClick={() =>
          window.scrollTo({
            top: 0,
            // The stylesheet cannot reach a scroll asked for in script, so
            // the preference is read here too.
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
              .matches
              ? "auto"
              : "smooth",
          })
        }
      >
        <ChevronUpIcon />
      </Button>
    </div>
  );

  return (
    <>
      {/* Over the picture of the title, so it stands on a surface of its own. */}
      <div ref={row}>
        <BackLink
          fallback={fallback}
          className="bg-background/75 hover:bg-secondary active:bg-secondary ml-0 h-11 rounded-xl px-4 pointer-coarse:h-11"
        />
      </div>

      {/* Null until the row has been looked at, which is after hydration. */}
      {docked === null ? null : createPortal(dock, document.body)}
    </>
  );
}
