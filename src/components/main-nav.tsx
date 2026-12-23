import { Glide } from "@/components/glide";
import Link from "@/components/link";
import { usePathname } from "@/client/navigation";

import { useNewsUnread } from "@/components/news-seen";
import { useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * Four destinations, and an admin entry that only administrators see.
 *
 * They are the four moments of the loop: arrive, look for something, follow
 * what you asked for, read what is going on. Polls moved into the news feed,
 * because a poll is news you can answer, and search left the nav entirely: it
 * is a key you press, not a place you go.
 *
 * They stand beside the lockup in the header, from the large breakpoint up, as
 * words on the bar rather than keys in a box: the header already holds four
 * things to press, and a frame around the places made it five. Below it the
 * same destinations are the tab bar at the foot of the screen, in `tab-bar.tsx`,
 * so the header stays one row on a phone.
 */
const LINKS = [
  { href: "/", key: "nav.home" },
  { href: "/discover", key: "nav.discover" },
  { href: "/activity", key: "nav.activity" },
  { href: "/news", key: "nav.news" },
] as const;

export function MainNav({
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

  const links = isStaff
    ? [...LINKS, { href: "/admin", key: "nav.admin" } as const]
    : LINKS;

  return (
    <nav
      aria-label={t("nav.primary")}
      className="relative isolate flex h-16 items-center gap-0.5"
    >
      <Glide at={pathname} className="rounded-full" />
      {links.map((link) => {
        const active =
          link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "focus-visible:ring-ring flex h-9 items-center rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 xl:px-3.5",
              active
                ? "text-background night:text-lit-foreground"
                : "text-foreground/80 hover:bg-foreground/8 hover:text-foreground",
            )}
          >
            {t(link.key)}
            {link.href === "/news" && unread ? <NewsDot /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Something new on the feed. A state indicator, so it may take the lamp, and a
 * dot alone is a code: the words are there for whoever cannot see it.
 */
export function NewsDot({ className }: { className?: string }) {
  const t = useTranslator();
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "bg-primary ml-1.5 inline-block size-1.5 rounded-full align-middle",
          className,
        )}
      />
      <span className="sr-only">{t("nav.newsUnread")}</span>
    </>
  );
}
