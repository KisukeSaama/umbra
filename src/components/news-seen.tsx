import { useEffect } from "react";

import { usePathname } from "@/client/navigation";
import { markNewsRead } from "@/client/shell";
import { request } from "@/components/client-api";

/** Whether to draw the dot on the "news" entry. */
export function useNewsUnread(unread: boolean): boolean {
  // On the feed itself the member is reading it: no dot pointing at the page
  // they are on.
  return !usePathname().startsWith("/news") && unread;
}

/**
 * Tells Umbra the feed was in front of this member, up to its newest note.
 *
 * Sent from the browser that showed the page, after it showed it: see
 * `/api/news/seen` for why a read does not write. A refusal changes nothing
 * worse than the dot coming back on the next visit, so it is silent.
 */
export function MarkNewsSeen({ through }: { through: string }) {
  useEffect(() => {
    request("/api/news/seen", { body: { through } })
      .then(markNewsRead)
      .catch(() => {});
  }, [through]);
  return null;
}
