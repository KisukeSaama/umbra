import "server-only";

import {
  requireMember,
  requireStaff,
  type CurrentAccount,
} from "@/lib/auth/session";
import type { Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/server";
import { checkRate, perMinute } from "@/lib/rate-limit";

export type ReadContext = {
  viewer: CurrentAccount;
  locale: Locale;
  search: URLSearchParams;
};

/** What a page, or one part of it, reads before it can be drawn. */
export type Read<Result> = (search: URLSearchParams) => Promise<Result>;

/**
 * Far above what reading takes, a page being two to eight reads: it bounds a
 * loop. Several of them ask the provider about whatever id they are given, and
 * the quota of Umbra in Janus is shared by everybody.
 */
const READS = perMinute(600);

/**
 * The guard is part of the declaration, so a read cannot be written without
 * saying whose it is. Every read checks for itself: the frame around a page is
 * not asked for again when one moves from a page to the next.
 */
function guarded(require: () => Promise<CurrentAccount>) {
  return <Result>(
      read: (context: ReadContext) => Promise<Result>,
    ): Read<Result> =>
    async (search) => {
      const viewer = await require();
      checkRate("pages", viewer.id, READS);
      return read({ viewer, locale: getLocale(), search });
    };
}

export const forMembers = guarded(requireMember);
export const forStaff = guarded(requireStaff);
