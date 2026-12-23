import Link from "next/link";

import { AccountMenu, SignInButton } from "@/components/account-menu";
import { UmbraWordmark } from "@/components/brand";
import { CommandPalette } from "@/components/command-palette";
import { MainNav } from "@/components/main-nav";
import { NotificationBell } from "@/components/notification-bell";
import { OpenPlex } from "@/components/open-plex";
import { currentAccount } from "@/lib/auth/session";
import { hasUnreadNews } from "@/lib/domain/announcements";
import { unreadCount } from "@/lib/domain/notifications";
import { getLocaleOverride, getTranslator } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

/**
 * One row, 64px, at every width.
 *
 * The member nav sits in it from the large breakpoint and moves to the tab
 * bar at the foot of the screen below that, so the header never grows a
 * second row: a sticky band is paid for on every screen of every page, and on
 * a phone it was a quarter of the glass. The row clears the notch on a phone
 * that has one, which is what `--umbra-sticky-top` accounts for.
 *
 * The bar is opaque and takes the colour of what the page opens on, orange, dark
 * or paper, so the first area of a page runs to the top of the glass. See
 * `data-umbra-top` in the stylesheet.
 *
 * What stands in it is ranked rather than boxed. Search is what members do most,
 * so it is the one thing drawn as an object, a field, and it takes the room a
 * phone has left. The way to Plex is a word, the bell a glyph and the account a
 * disc: four grey keys of the same height said that all four mattered as much.
 *
 * `full` lets it run to the edges instead of into the reading column. The site
 * is read, so it is kept narrow; the workspace is worked in, where a table and
 * a map want the whole desk and the header has to line up with them.
 */
export async function SiteHeader({ full = false }: { full?: boolean } = {}) {
  const [account, t, localeOverride] = await Promise.all([
    currentAccount(),
    getTranslator(),
    getLocaleOverride(),
  ]);
  // The link to the workspace is for anyone who has one: the administrator and
  // the assistants they named.
  const isStaff = account !== null && account.role !== "member";

  // Rendered with the page rather than polled: the count is true on arrival and
  // catches up on the next navigation, which is enough for a bell.
  const [unread, newsUnread] = account
    ? await Promise.all([unreadCount(account.id), hasUnreadNews(account.id)])
    : [0, false];

  return (
    <header className="umbra-header text-foreground border-border/60 bg-background sticky top-0 z-40 border-b pt-[env(safe-area-inset-top)] transition-colors">
      <div
        className={cn(
          "flex h-16 items-center justify-between gap-2 sm:gap-4",
          full ? "w-full px-4 sm:px-6 lg:px-8" : "umbra-container",
        )}
      >
        <div className="flex shrink-0 items-center gap-4 xl:gap-8">
          <Link
            href="/"
            className="focus-visible:ring-ring/50 shrink-0 rounded-lg outline-none focus-visible:ring-3"
          >
            {/* On a phone the mark stands alone, and the search field takes the
                room the lockup's two lines would. */}
            <UmbraWordmark forLabel={t("brand.for")} compact markOnlyBelowSm />
          </Link>

          <div className="hidden lg:block">
            <MainNav isStaff={isStaff} newsUnread={newsUnread} />
          </div>
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end sm:gap-1.5">
          {account ? (
            <>
              {/* Search lives here, one keystroke from every page: checking
                  whether a title is already on the server is the thing members
                  do most, and it should not need a destination. It is also the
                  only palette on the page: the home hero carries a field that
                  opens this one. */}
              <CommandPalette />
              <OpenPlex />
              <NotificationBell unread={unread} />
              <AccountMenu
                username={account.username}
                role={account.role}
                localeOverride={localeOverride}
              />
            </>
          ) : (
            <SignInButton />
          )}
        </div>
      </div>
    </header>
  );
}
