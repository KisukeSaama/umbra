import Link from "@/components/link";
import { usePathname } from "@/client/navigation";
import { useEffect, useState, type ReactNode } from "react";

import {
  ADMIN_GROUPS,
  ADMIN_LINKS,
  currentLink,
  isCurrent,
  type AdminLink,
} from "@/components/admin/nav-links";
import { Glide } from "@/components/glide";
import { ChevronLeftIcon, MenuIcon } from "@/components/icons";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { AdminCounts } from "@/lib/domain/admin";
import { useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * The workspace shell.
 *
 * The member side is a place to look at things; this is a place to work, so it
 * is built like one: the sections stay on screen with what needs somebody now,
 * the heading says where you are and explains nothing, and the content column
 * gets the rest of the width.
 *
 * From the large breakpoint the sidebar is there, at rest, scrolling on
 * its own. Below it, it becomes a drawer: a phone has no room for a permanent
 * column, and a row of nine tabs scrolling sideways is a menu you have to hunt
 * through. A bar above the content names the section there and opens the rest.
 *
 * The assistants share this workspace. They can read the accounts section, since
 * knowing who is here is part of helping, but nothing on it that hands out
 * access is drawn for them. Hiding is a courtesy, not the guard: the page and
 * the route check for themselves.
 *
 * The drawer is a real dialog rather than a panel that says it is one. A panel
 * announcing `aria-modal` while leaving focus behind on the page underneath
 * lets Tab walk out of the open menu into the content it covers, and closing
 * it leaves the keyboard nowhere. Moving the focus, trapping it and
 * giving it back is exactly what the dialog primitive already does, and it
 * brings the Escape key and the scroll lock with it.
 */
export function AdminShell({
  counts,
  isAdmin,
  children,
}: {
  counts: AdminCounts;
  isAdmin: boolean;
  children: ReactNode;
}) {
  const t = useTranslator();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = ADMIN_LINKS.filter((link) => isAdmin || !link.adminOnly);
  const current = currentLink(pathname);

  // The drawer closes when the destination changes: on a phone the tap that
  // navigates and the tap that dismisses have to be the same one. Adjusted
  // during the render that brings the new address rather than in an effect
  // afterwards, so the drawer is never painted over the page it just left.
  const [shownFor, setShownFor] = useState(pathname);
  if (shownFor !== pathname) {
    setShownFor(pathname);
    setOpen(false);
  }

  // From the large breakpoint the sidebar is there at rest and the drawer has
  // nothing left to open, so a window growing past it closes the drawer: a
  // modal dialog left open under a layout that no longer needs it would hold
  // the focus in a menu with no reason left to be there. Only the crossing is
  // watched, never the current width, because the only way in is a button that
  // exists below that breakpoint alone.
  useEffect(() => {
    if (!open) return;
    const wide = window.matchMedia("(min-width: 64rem)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div
        data-umbra-top="night"
        // What pins clears the header on a wide screen, and the section bar,
        // which takes its place, on a narrow one.
        className="flex w-full flex-1 max-lg:[--umbra-sticky-top:calc(3.5rem+env(safe-area-inset-top))]"
      >
        {/* Resting sidebar, wide screens only. Sticky under the site header,
            with its own scroll so a long list never pushes the page down.
            It starts under the hairline of the header, or every page would be
            a pixel taller than the screen, and runs on past a page that ends
            between two pixels, as the footer does. */}
        <aside
          aria-label={t("admin.nav.sections")}
          className="dark umbra-night umbra-hairline sticky top-16 -mt-px hidden h-[calc(100svh-4rem)] shadow-[0_2px_0_var(--background)] w-60 shrink-0 flex-col overflow-y-auto border-r [scrollbar-color:color-mix(in_oklab,var(--foreground)_25%,transparent)_transparent] [scrollbar-width:thin] px-3 py-6 lg:flex"
        >
          <NavList links={links} counts={counts} pathname={pathname} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <SectionBar current={current} counts={counts} />

          <main className="relative w-full min-w-0 flex-1 px-4 pt-6 pb-10 sm:px-6 lg:px-10 lg:pt-12">
            {/* On a narrow screen the bar above already carries the name. The
                desk opens on its work, which fills the first screen. Where a
                section opens on an area, the name stands on it: see
                `AdminArea`, which counts on these heights. */}
            <h1
              className={
                current.href === "/admin"
                  ? "sr-only"
                  : cn(
                      "relative z-10 umbra-title-2 w-fit max-lg:sr-only lg:mb-10",
                      current.area === "sun" && "umbra-sun bg-transparent!",
                      current.area === "night" &&
                        "dark umbra-night bg-transparent!",
                    )
              }
            >
              {t(current.key)}
            </h1>

            {/* The width is there to work in, up to where the two ends of a row
                stop reading as one; an area runs to the edge. While a
                bar is pinned the page is never too short to keep it so. */}
            <div className="space-y-6 has-data-bar-stuck:min-h-[calc(100lvh-var(--umbra-sticky-top))] data-bar-stuck:min-h-[calc(100lvh-var(--umbra-sticky-top))] [&>*:not([data-area],[data-pinned-bar])]:max-w-[140rem]">
              {children}
            </div>
          </main>
        </div>

        <Drawer links={links} counts={counts} pathname={pathname} />
      </div>
    </Dialog>
  );
}

/**
 * The bar that names the section on a narrow screen, and opens the others.
 *
 * One button, because the name of where you are and the way to somewhere else
 * are the same place to look. It stays sticky, at the very top once the site
 * header has left with the page: the menu must be reachable from the bottom of
 * a long list without scrolling back up.
 */
function SectionBar({
  current,
  counts,
}: {
  current: AdminLink;
  counts: AdminCounts;
}) {
  const t = useTranslator();

  return (
    <div className="dark umbra-night umbra-hairline sticky top-[env(safe-area-inset-top)] z-30 border-b px-4 sm:px-6 lg:hidden">
      <DialogTrigger
        aria-label={`${t("admin.nav.sections")}: ${t(current.key)}`}
        className="focus-visible:ring-ring flex h-14 w-full items-center gap-3 rounded-md text-left outline-none focus-visible:ring-3"
      >
        <MenuIcon className="size-5 shrink-0" />
        <span className="umbra-heading-3 truncate">{t(current.key)}</span>
        <Count link={current} counts={counts} />
      </DialogTrigger>
    </div>
  );
}

/**
 * The sections, as a sheet down the left edge.
 *
 * Built on the dialog primitive, travelling in from the side rather than
 * growing out of the middle. The heading is the dialog
 * title, which is what names the drawer to a reader who cannot see it, and the
 * close button is the primitive's own.
 */
function Drawer({
  links,
  counts,
  pathname,
}: {
  links: AdminLink[];
  counts: AdminCounts;
  pathname: string;
}) {
  const t = useTranslator();

  return (
    <DialogContent className="top-0 bottom-0 left-0 max-h-none w-72 max-w-[85vw] translate-x-0 translate-y-0 rounded-none rounded-r-xl data-open:zoom-in-100 data-open:slide-in-from-left data-closed:zoom-out-100 data-closed:slide-out-to-left">
      <DialogTitle className="px-3 pr-10">{t("admin.title")}</DialogTitle>

      <NavList links={links} counts={counts} pathname={pathname} />
      <BackToSite />
    </DialogContent>
  );
}

function NavList({
  links,
  counts,
  pathname,
}: {
  links: AdminLink[];
  counts: AdminCounts;
  pathname: string;
}) {
  const t = useTranslator();

  return (
    <nav aria-label={t("admin.title")} className="relative isolate space-y-6">
      <Glide at={pathname} className="mb-0! rounded-lg" />
      {ADMIN_GROUPS.map((group) => {
        const groupLinks = links.filter((link) => link.group === group.group);
        if (groupLinks.length === 0) return null;

        return (
          <div key={group.group}>
            {/* Sentence case at the small size: uppercase with tracking is
                spent on the wordmark, and a group name in a nav is not one. */}
            <p className="text-muted-foreground px-3 pb-1 text-xs font-medium">
              {t(group.key)}
            </p>
            <ul className="space-y-0.5">
              {groupLinks.map((link) => {
                const active = isCurrent(link.href, pathname);
                const Icon = link.icon;
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "focus-visible:ring-ring flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors outline-none focus-visible:ring-3 pointer-coarse:min-h-11",
                        active
                          ? "text-background night:text-lit-foreground font-medium"
                          : "text-foreground/80 hover:bg-secondary/60 hover:text-foreground",
                      )}
                    >
                      <Icon className="shrink-0" />
                      <span className="min-w-0 flex-1 truncate">
                        {t(link.key)}
                      </span>
                      <Count link={link} counts={counts} active={active} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

/**
 * The figure at the end of a row.
 *
 * A zero is not drawn: an empty queue should read as nothing there, not as a
 * badge saying nothing there. A failing job is the one count that turns red,
 * because it is the only one that is not simply work waiting.
 */
function Count({
  link,
  counts,
  active = false,
}: {
  link: AdminLink;
  counts: AdminCounts;
  /** On the row one is on, which has a ground of its own. */
  active?: boolean;
}) {
  if (!link.count) return null;
  const value = counts[link.count];
  if (!value) return null;

  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums",
        active
          ? "bg-current/12"
          : link.alarming
            ? "bg-destructive/10 text-destructive"
            : "bg-primary/10 night:bg-foreground/10 text-primary",
      )}
    >
      {value}
    </span>
  );
}

/**
 * The way out, in the drawer alone.
 *
 * A phone has no member nav in the workspace, so the sections are followed by
 * the door. On a wide screen the header carries that nav on every page, and a
 * second way home at the foot of the sidebar was one nobody looked for.
 */
function BackToSite() {
  const t = useTranslator();
  return (
    <Link
      href="/"
      className="text-muted-foreground hover:bg-secondary/60 hover:text-foreground focus-visible:ring-ring flex items-center gap-2 rounded-lg px-3 py-2 text-sm pointer-coarse:min-h-11 transition-colors outline-none focus-visible:ring-3"
    >
      <ChevronLeftIcon className="shrink-0" />
      {t("admin.backToSite")}
    </Link>
  );
}
