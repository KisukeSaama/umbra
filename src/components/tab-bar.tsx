import { Glide } from "@/components/glide";
import Link from "@/components/link";
import { usePathname } from "@/client/navigation";

import {
  AnnounceIcon,
  CompassIcon,
  DashboardIcon,
  FollowUpIcon,
  HouseIcon,
} from "@/components/icons";
import { NewsDot } from "@/components/main-nav";
import { useNewsUnread } from "@/components/news-seen";
import { useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * The member nav on a phone: a bar of tabs at the foot of the screen.
 *
 * A second row under the header would cost a quarter of a phone screen to a
 * sticky band before a single poster was in sight, and put the four
 * destinations at the one edge a thumb does not reach. Down here the header
 * is one row and every destination is under the thumb, which is
 * where every app the members already use keeps them.
 *
 * It floats, a sheet of its own as the title dock is, and the page sinks into
 * its own colour behind it rather than showing in slivers under its edge.
 * The tabs share the width evenly, four or five of them, which is why the
 * longest names have a short form here.
 *
 * The same four destinations as the desktop nav, in the same order, with the
 * admin entry for the staff. The one you are on stands on ink, icon and word
 * together, which is seen at arm's length where a line two pixels high was not.
 * The bar is licensed to blur, since the page scrolls under it, and it sets
 * `--umbra-tabbar` on the body through the stylesheet, so the title dock
 * and the toasts step over it without being told.
 */
const TABS = [
  { href: "/", key: "nav.home", icon: HouseIcon },
  { href: "/discover", key: "nav.discover", icon: CompassIcon },
  { href: "/activity", key: "nav.activityShort", icon: FollowUpIcon },
  { href: "/news", key: "nav.newsShort", icon: AnnounceIcon },
] as const;

export function TabBar({
  isStaff,
  newsUnread = false,
}: {
  isStaff: boolean;
  /** A note went out since this member last opened the feed. */
  newsUnread?: boolean;
}) {
  const t = useTranslator();
  const pathname = usePathname();
  const unread = useNewsUnread(newsUnread);

  const tabs = isStaff
    ? [
        ...TABS,
        { href: "/admin", key: "nav.admin", icon: DashboardIcon } as const,
      ]
    : TABS;

  return (
    <nav
      aria-label={t("nav.primary")}
      className="umbra-tabbar pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pt-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div className="umbra-glass ring-foreground/10 pointer-events-auto mx-auto flex h-16 max-w-md rounded-3xl p-1.5 shadow-lg ring-1 relative isolate">
        {/* A layer of its own, or the mark would lie under the glass. */}
        <div className="relative isolate flex flex-1">
          <Glide at={pathname} className="rounded-[1.125rem]" />
          <ul className="flex flex-1 items-stretch gap-0.5">
            {tabs.map((tab) => {
              const active =
                tab.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(tab.href);
              const Icon = tab.icon;
              return (
                <li key={tab.href} className="min-w-0 flex-1">
                  <Link
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "focus-visible:ring-ring relative flex h-full flex-col items-center justify-center gap-1 rounded-[1.125rem] text-[clamp(0.625rem,3vw,0.75rem)] transition-colors outline-none focus-visible:ring-3 focus-visible:ring-inset",
                      active
                        ? "text-background night:text-lit-foreground font-medium"
                        : "text-muted-foreground active:text-foreground",
                    )}
                  >
                    <span className="relative">
                      <Icon
                        className="size-6"
                        weight={active ? "fill" : "light"}
                        aria-hidden
                      />
                      {tab.href === "/news" && unread ? (
                        <NewsDot className="absolute -top-0.5 -right-1 ml-0 size-2" />
                      ) : null}
                    </span>
                    <span className="max-w-full truncate leading-none">
                      {t(tab.key)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </nav>
  );
}
