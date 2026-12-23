import "server-only";

import { currentAccount } from "@/lib/auth/session";
import { hasUnreadNews } from "@/lib/domain/announcements";
import { unreadCount } from "@/lib/domain/notifications";
import { env } from "@/lib/env";
import { getLocale, getLocaleOverride, serverName } from "@/lib/i18n/server";
import { daylight } from "@/lib/sun";
import { sunPlace } from "@/lib/sun-place";

/**
 * What the frame around every page needs, signed in or not.
 *
 * Written into the document, so it is plain JSON, and read again only when
 * something was changed: the count of the bell is true on arrival and is kept
 * up by its own stream afterwards.
 */
export async function shell() {
  const account = await currentAccount();
  const [unread, newsUnread] = account
    ? await Promise.all([unreadCount(account.id), hasUnreadNews(account.id)])
    : [0, false];
  return {
    account,
    unread,
    newsUnread,
    locale: getLocale(),
    localeOverride: getLocaleOverride(),
    serverName: serverName(),
    daylight: daylight(Date.now(), sunPlace()),
    devLogin: env().DEV_LOGIN && env().NODE_ENV !== "production",
  };
}

export type Shell = Awaited<ReturnType<typeof shell>>;
