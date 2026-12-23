import "server-only";

import {
  listRequestsBy,
  recentArrivalsFor,
  type RequestRow,
} from "@/lib/domain/requests";
import { listReportsFollowedBy, type ReportRow } from "@/lib/domain/reports";

/** One line of "what you asked for", whichever table it came out of. */
export type FollowUpEntry =
  { kind: "request"; request: RequestRow } | { kind: "ask"; ask: ReportRow };

export function askedAt(entry: FollowUpEntry): Date {
  return entry.kind === "request"
    ? entry.request.createdAt
    : entry.ask.createdAt;
}

/**
 * The member's own requests, for the top of the home page.
 *
 * What landed this week comes first, because it is the answer they are waiting
 * for, then what is still on its way, newest first. Faults stay on the
 * follow-up page: they are about something already here.
 */
export async function followUpGlance(
  accountId: string,
  limit = 8,
): Promise<FollowUpEntry[]> {
  const window = { limit, offset: 0, stage: "live" as const };
  const [arrived, requests, asks] = await Promise.all([
    recentArrivalsFor(accountId, limit),
    listRequestsBy(accountId, window),
    listReportsFollowedBy(accountId, { ...window, nature: "ask" }),
  ]);

  const live: FollowUpEntry[] = [
    ...requests.map((request) => ({ kind: "request" as const, request })),
    ...asks.map((ask) => ({ kind: "ask" as const, ask })),
  ].sort((a, b) => askedAt(b).getTime() - askedAt(a).getTime());

  return [
    ...arrived.map((request) => ({ kind: "request" as const, request })),
    ...live,
  ].slice(0, limit);
}
