import {
  AccountsIcon,
  AnnounceIcon,
  DashboardIcon,
  DiskIcon,
  FlagIcon,
  RequestIcon,
  SearchIcon,
  SeriesIcon,
  SyncIcon,
  type IconProps,
} from "@/components/icons";
import type { ComponentType } from "react";

import type { AdminCounts } from "@/lib/domain/admin";
import type { TranslationKey } from "@/lib/i18n";

/**
 * The workspace, in one list.
 *
 * The sidebar, the mobile drawer and the page heading all read from here, so a
 * section is named and counted in a single place and the three can
 * never disagree about what the administrator is looking at.
 *
 * Three groups, in the order a day tends to go: what is waiting on a decision,
 * what is said to the community, and what the machine is doing.
 */

export type AdminGroup = "work" | "community" | "server";

/** The colour of the strong area a section opens on. */
export type AdminTone = "sun" | "night";

export type AdminLink = {
  href: string;
  key: TranslationKey;
  icon: ComponentType<IconProps>;
  group: AdminGroup;
  /** Which figure sits at the end of the row, if any. */
  count?: keyof AdminCounts;
  /** A count worth an alarm rather than a tally. */
  alarming?: boolean;
  adminOnly?: boolean;
  /**
   * Set where the section opens on an area rather than on paper: the name
   * stands on it, and the shell has to know before the page is there.
   */
  area?: AdminTone;
};

export const ADMIN_GROUPS: { group: AdminGroup; key: TranslationKey }[] = [
  { group: "work", key: "admin.nav.group.work" },
  { group: "community", key: "admin.nav.group.community" },
  { group: "server", key: "admin.nav.group.server" },
];

export const ADMIN_LINKS: AdminLink[] = [
  {
    href: "/admin",
    key: "admin.nav.dashboard",
    icon: DashboardIcon,
    group: "work",
  },
  {
    href: "/admin/requests",
    key: "admin.nav.requests",
    icon: RequestIcon,
    group: "work",
    count: "requests",
  },
  {
    href: "/admin/reports",
    key: "admin.nav.reports",
    icon: FlagIcon,
    group: "work",
    count: "reports",
  },
  {
    href: "/admin/series",
    key: "admin.nav.series",
    icon: SeriesIcon,
    group: "work",
    count: "episodes",
  },
  {
    href: "/admin/announcements",
    key: "admin.nav.announcements",
    icon: AnnounceIcon,
    group: "community",
    count: "drafts",
    area: "sun",
  },
  {
    href: "/admin/accounts",
    key: "admin.nav.accounts",
    icon: AccountsIcon,
    group: "community",
  },
  {
    href: "/admin/search-sites",
    key: "admin.nav.searchSites",
    icon: SearchIcon,
    group: "server",
  },
  {
    href: "/admin/storage",
    key: "admin.nav.storage",
    icon: DiskIcon,
    group: "server",
    area: "sun",
  },
  {
    href: "/admin/sync",
    key: "admin.nav.sync",
    icon: SyncIcon,
    group: "server",
    count: "failingJobs",
    area: "night",
    alarming: true,
  },
];

/** The dashboard owns only its own address; every other section owns its tree. */
export function isCurrent(href: string, pathname: string) {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

export function currentLink(pathname: string): AdminLink {
  const matches = ADMIN_LINKS.filter((link) => isCurrent(link.href, pathname));
  // The longest match wins, so a future `/admin/series/123` still reads as the
  // series section rather than as the dashboard.
  return (
    matches.sort((a, b) => b.href.length - a.href.length)[0] ?? ADMIN_LINKS[0]
  );
}
