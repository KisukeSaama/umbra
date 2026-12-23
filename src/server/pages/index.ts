import "server-only";

import { stringify } from "devalue";

import { errorResponse } from "@/lib/api";
import { rememberReads } from "@/lib/request-context";
import { activity } from "@/server/pages/activity";
import * as admin from "@/server/pages/admin";
import { adminShell, desk, deskDetail, deskRail } from "@/server/pages/desk";
import { shell } from "@/server/pages/shell";
import * as site from "@/server/pages/site";

/**
 * Everything the interface can read to draw itself, by name.
 *
 * One name is one page or one part of a page that arrives on its own. They are
 * the server half of `src/client/reads.ts`, which takes its types from here:
 * what a read answers and what a page is given cannot drift apart.
 */
export const reads = {
  shell,
  home: site.home,
  "home/week": site.week,
  trending: site.trending,
  "discover/airing": site.airing,
  "discover/for-you": site.forYou,
  "discover/from-your-requests": site.fromYourRequests,
  "discover/in-cinemas": site.inCinemas,
  news: site.news,
  "news/month": site.month,
  person: site.person,
  title: site.title,
  "title/score": site.score,
  "title/saga": site.saga,
  "title/similar": site.similar,
  "title/more": site.more,
  activity,
  "admin/shell": adminShell,
  "admin/desk": desk,
  "admin/desk/detail": deskDetail,
  "admin/desk/rail": deskRail,
  "admin/accounts": admin.accounts,
  "admin/announcements": admin.announcements,
  "admin/reports": admin.reports,
  "admin/requests": admin.requests,
  "admin/search-sites": admin.searchSites,
  "admin/series": admin.series,
  "admin/storage": admin.storage,
  "admin/sync": admin.sync,
};

export type Reads = {
  [Name in keyof typeof reads]: Awaited<ReturnType<(typeof reads)[Name]>>;
};

type ReadName = keyof typeof reads;
export const readNames = Object.keys(reads) as ReadName[];

/**
 * One read, answered.
 *
 * Written with `devalue` and not as plain JSON: a page is given dates, maps and
 * absences as the domain made them, and nothing has to be put back together on
 * the other side.
 */
export async function answerRead(
  name: ReadName,
  request: Request,
): Promise<Response> {
  try {
    rememberReads();
    const result = await reads[name](new URL(request.url).searchParams);
    return new Response(stringify(result), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
