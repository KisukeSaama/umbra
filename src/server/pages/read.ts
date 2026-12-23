import "server-only";

import {
  requireMember,
  requireStaff,
  type CurrentAccount,
} from "@/lib/auth/session";
import type { Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/server";

export type ReadContext = {
  viewer: CurrentAccount;
  locale: Locale;
  search: URLSearchParams;
};

/** What a page, or one part of it, reads before it can be drawn. */
export type Read<Result> = (search: URLSearchParams) => Promise<Result>;

/**
 * The guard is part of the declaration, so a read cannot be written without
 * saying whose it is. Every read checks for itself: the frame around a page is
 * not asked for again when one moves from a page to the next.
 */
function guarded(require: () => Promise<CurrentAccount>) {
  return <Result>(
      read: (context: ReadContext) => Promise<Result>,
    ): Read<Result> =>
    async (search) =>
      read({ viewer: await require(), locale: getLocale(), search });
}

export const forMembers = guarded(requireMember);
export const forStaff = guarded(requireStaff);
