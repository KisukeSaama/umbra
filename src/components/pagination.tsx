import Link from "@/components/link";

import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { pageHref, type Page } from "@/lib/pagination";
import { useI18n } from "@/lib/i18n/client";

/**
 * The bar at the foot of a long list.
 *
 * Two steps and a position, nothing else. A row of numbered pages is a control
 * built for jumping to page seven, and nobody jumps to page seven of a feed
 * read newest first: they read on, or they stop. The count is still printed,
 * because a reader who has scrolled a while wants to know whether the end is
 * near.
 *
 * Both steps are real links, so the middle click and the context menu work and
 * a page can be shared. The step that leads nowhere is drawn as text rather
 * than as a dead link: there is nothing there to open in a new tab.
 *
 * The anchor is what makes paging bearable on a page holding two lists: the
 * link lands on the heading of the list that moved rather than at the top of
 * the screen.
 *
 * `still` leaves the scroll to the list: the workspace pins the bar its lists
 * are worked with, and turning a page must not throw the reader to the top of
 * the screen. See `PinnedBar`.
 *
 * The compact form is the same bar drawn small enough to sit in a toolbar above
 * the list: the steps keep their icon and lose their word, which stays for a
 * screen reader. A queue worked through page after page needs the next step
 * where the reader already is, not at the foot of twenty rows of buttons.
 */
export function Pagination({
  page,
  pathname,
  params,
  paramKey = "page",
  hash,
  label,
  compact = false,
  still = false,
  className,
}: {
  page: Page;
  pathname: string;
  params: URLSearchParams;
  paramKey?: string;
  hash?: string;
  /** Names the list this bar belongs to, for a reader who cannot see it. */
  label: string;
  /** Icon steps around the position, for a toolbar above the list. */
  compact?: boolean;
  /** The list keeps its own place when the page turns. */
  still?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  if (page.pageCount <= 1) return null;

  const step = cn(
    buttonVariants({ variant: "ghost", size: compact ? "icon-sm" : "sm" }),
    // Two steps and the position share one line of a phone, where the words are
    // enough and the arrows pushed the last of them past the edge.
    !compact && "max-sm:[&_svg]:hidden",
  );
  // Drawn without the key: a step that leads nowhere must not look pressable.
  const spent = cn(
    step,
    "text-muted-foreground/60 pointer-events-none bg-transparent inset-ring-0",
  );
  const previous = page.page - 1;
  const next = page.page + 1;

  return (
    <nav
      aria-label={label}
      className={cn(
        compact
          ? "flex items-center gap-1"
          : "mt-8 flex items-center justify-between gap-2 sm:gap-4",
        className,
      )}
    >
      {page.page > 1 ? (
        <Link
          href={pageHref(pathname, params, paramKey, previous, hash)}
          scroll={!still}
          className={step}
          rel="prev"
          title={compact ? t("pagination.previous") : undefined}
        >
          <ChevronLeftIcon data-icon="inline-start" />
          <span className={cn(compact && "sr-only")}>
            {t("pagination.previous")}
          </span>
        </Link>
      ) : (
        <span className={spent} aria-hidden>
          <ChevronLeftIcon data-icon="inline-start" />
          <span className={cn(compact && "sr-only")}>
            {t("pagination.previous")}
          </span>
        </span>
      )}

      <p
        className={cn(
          "text-muted-foreground text-xs whitespace-nowrap tabular-nums",
          // A toolbar on a phone has room for the steps; the foot says where.
          compact && "max-sm:sr-only",
        )}
      >
        {t("pagination.position", {
          page: page.page,
          pages: page.pageCount,
        })}
      </p>

      {page.page < page.pageCount ? (
        <Link
          href={pageHref(pathname, params, paramKey, next, hash)}
          scroll={!still}
          className={step}
          rel="next"
          title={compact ? t("pagination.next") : undefined}
        >
          <span className={cn(compact && "sr-only")}>
            {t("pagination.next")}
          </span>
          <ChevronRightIcon data-icon="inline-end" />
        </Link>
      ) : (
        <span className={spent} aria-hidden>
          <span className={cn(compact && "sr-only")}>
            {t("pagination.next")}
          </span>
          <ChevronRightIcon data-icon="inline-end" />
        </span>
      )}
    </nav>
  );
}
