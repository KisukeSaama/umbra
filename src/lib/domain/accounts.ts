import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";

import { db } from "@/lib/db";
import {
  accounts,
  CLOSED_REQUEST_STATUSES,
  mediaRequests,
  reportFollowers,
  reports,
  requestFollowers,
  type AccountRole,
} from "@/lib/db/schema";
import { containsPattern } from "@/lib/domain/library";
import { serverMembersOrNull, stillOnServer } from "@/lib/domain/membership";
import { sortKeyColumn } from "@/lib/domain/sort-key";
import {
  DEFAULT_DIRECTORY_SORT,
  isDefaultDirectorySort,
  type DirectorySort,
} from "@/lib/directory-sort";
import { BadRequestError, NotFoundError } from "@/lib/errors";
import {
  queueSearchTerms,
  REPORT_STAGE_STATUSES,
  REQUEST_STAGE_STATUSES,
  type QueueStage,
} from "@/lib/queue";
import { ASK_REASONS } from "@/lib/reports/reasons";

/**
 * Accounts.
 *
 * An account is a Plex identity plus a role. There is no profile, no e-mail, no
 * public presence and no status: it exists because plex.tv confirmed the server
 * is shared with that person, and that is all it takes to be a member. What
 * accounts are for is keeping the place private and counting one vote per
 * person.
 */

export type AccountRow = {
  id: string;
  username: string;
  role: AccountRole;
  createdAt: Date;
  /**
   * The last sign-in, and nothing finer: a session lasts weeks, and somebody
   * who comes every evening signs in about once a month.
   */
  lastSeenAt: Date;
  /** The staff's own reminder of who this is, shown on the accounts page only. */
  staffNote: string | null;
  /**
   * Whether the media server is still shared with this person, or `null` when
   * the share list cannot be had and the question stays unanswered.
   *
   * The Plex id it is computed from stays here: the administration is shown an
   * answer, never an identifier it has no use for.
   */
  onServer: boolean | null;
};

/** The staff on one side, everybody else on the other. */
export type AccountGroup = "team" | "members";

/**
 * One half of the directory, last sign-in first unless a column says otherwise.
 *
 * Left to that order, the staff come by role, the administrator ahead of the assistants:
 * there are few of them, and who they are matters more than when they came.
 */
export async function listAccounts(
  group: AccountGroup,
  /** What was typed in the search box: every word, in the name or the note. */
  search = "",
  /** The slice to read, when the caller pages. Everything, when it does not. */
  window?: { limit: number; offset: number },
  sort: DirectorySort = DEFAULT_DIRECTORY_SORT,
): Promise<AccountRow[]> {
  const query = db()
    .select({
      id: accounts.id,
      plexAccountId: accounts.plexAccountId,
      username: accounts.username,
      role: accounts.role,
      createdAt: accounts.createdAt,
      lastSeenAt: accounts.lastSeenAt,
      staffNote: accounts.staffNote,
    })
    .from(accounts)
    .where(directoryFilter(group, search))
    .orderBy(
      ...(group === "team" && isDefaultDirectorySort(sort)
        ? [asc(accounts.role)]
        : []),
      ...directoryOrder(sort),
      desc(accounts.lastSeenAt),
      asc(accounts.id),
    );

  const [rows, shared] = await Promise.all([
    window ? query.limit(window.limit).offset(window.offset) : query,
    serverMembersOrNull(),
  ]);

  return rows.map(({ plexAccountId, ...row }) => ({
    ...row,
    onServer: stillOnServer(plexAccountId, shared),
  }));
}

/** One column of the directory; whoever has no note comes last either way. */
function directoryOrder({ column, descending }: DirectorySort) {
  const way = descending ? desc : asc;
  switch (column) {
    case "name":
      return [way(sortKeyColumn(accounts.username))];
    case "who":
      return [
        sql`${accounts.staffNote} IS NULL`,
        way(sortKeyColumn(accounts.staffNote)),
      ];
    case "seen":
      return [way(accounts.lastSeenAt)];
    case "since":
      return [way(accounts.createdAt)];
    case "requests":
      return [way(inFlightCount)];
  }
}

/** What `requestsInFlight` counts for one account, as something to sort by. */
const inFlightCount = sql`(
  (SELECT count(*) FROM ${requestFollowers}
     JOIN ${mediaRequests} ON ${mediaRequests.id} = ${requestFollowers.requestId}
    WHERE ${requestFollowers.accountId} = ${accounts.id}
      AND ${notInArray(mediaRequests.status, [...CLOSED_REQUEST_STATUSES, "available"])})
  + (SELECT count(*) FROM ${reportFollowers}
       JOIN ${reports} ON ${reports.id} = ${reportFollowers.reportId}
      WHERE ${reportFollowers.accountId} = ${accounts.id}
        AND ${inArray(reports.reason, [...ASK_REASONS])}
        AND ${isNull(reports.closedAt)})
)`;

/** How many members a search of the directory finds, for its pager. */
export async function countDirectory(
  group: AccountGroup,
  search = "",
): Promise<number> {
  const [row] = await db()
    .select({ count: sql<number>`count(*)::int` })
    .from(accounts)
    .where(directoryFilter(group, search));
  return row?.count ?? 0;
}

function directoryFilter(group: AccountGroup, search: string) {
  return and(
    group === "team"
      ? ne(accounts.role, "member")
      : eq(accounts.role, "member"),
    ...queueSearchTerms(search).map((term) => {
      const pattern = containsPattern(term);
      return or(
        ilike(accounts.username, pattern),
        ilike(accounts.staffNote, pattern),
      );
    }),
  );
}

/** What somebody is still waiting on, and where in the queue most of it is. */
export type InFlight = { count: number; stage: QueueStage };

/**
 * How many titles each of these accounts is still waiting on.
 *
 * Counted the way the request queue lists them, a season asked for included,
 * over everybody who follows the row and not only whoever opened it. The stage
 * is the first one of the queue holding any, so the link to it never opens on
 * an empty tab.
 */
export async function requestsInFlight(
  accountIds: string[],
): Promise<Map<string, InFlight>> {
  const inFlight = new Map<string, InFlight>();
  if (accountIds.length === 0) return inFlight;

  const [requested, asked] = await Promise.all([
    db()
      .select({
        accountId: requestFollowers.accountId,
        status: mediaRequests.status,
        count: sql<number>`count(*)::int`,
      })
      .from(requestFollowers)
      .innerJoin(
        mediaRequests,
        eq(mediaRequests.id, requestFollowers.requestId),
      )
      .where(
        and(
          inArray(requestFollowers.accountId, accountIds),
          notInArray(mediaRequests.status, [
            ...CLOSED_REQUEST_STATUSES,
            "available",
          ]),
        ),
      )
      .groupBy(requestFollowers.accountId, mediaRequests.status),
    db()
      .select({
        accountId: reportFollowers.accountId,
        status: reports.status,
        count: sql<number>`count(*)::int`,
      })
      .from(reportFollowers)
      .innerJoin(reports, eq(reports.id, reportFollowers.reportId))
      .where(
        and(
          inArray(reportFollowers.accountId, accountIds),
          inArray(reports.reason, [...ASK_REASONS]),
          isNull(reports.closedAt),
        ),
      )
      .groupBy(reportFollowers.accountId, reports.status),
  ]);

  const perAccount = new Map<string, Record<string, number>>();
  const add = (accountId: string, stage: QueueStage, count: number) => {
    const row = perAccount.get(accountId) ?? {};
    row[stage] = (row[stage] ?? 0) + count;
    perAccount.set(accountId, row);
  };
  for (const { accountId, status, count } of requested)
    for (const stage of LIVE_STAGES)
      if (REQUEST_STAGE_STATUSES[stage]?.includes(status))
        add(accountId, stage, count);
  for (const { accountId, status, count } of asked)
    for (const stage of ["todo", "doing"] as const)
      if (REPORT_STAGE_STATUSES[stage]?.includes(status))
        add(accountId, stage, count);

  for (const [accountId, row] of perAccount)
    inFlight.set(accountId, {
      count: LIVE_STAGES.reduce((sum, stage) => sum + (row[stage] ?? 0), 0),
      stage: LIVE_STAGES.find((stage) => row[stage]) ?? "todo",
    });
  return inFlight;
}

const LIVE_STAGES = ["todo", "doing", "later"] as const;

/**
 * How many accounts there are: the denominator of a participation rate and of
 * the reach of a note.
 *
 * Not the number of people the server is shared with, which is larger and
 * always will be: having the server does not mean having opened Umbra, and a
 * question is only asked of those who did.
 */
export async function countAccounts(): Promise<number> {
  const [row] = await db()
    .select({ count: sql<number>`count(*)::int` })
    .from(accounts);
  return row?.count ?? 0;
}

/**
 * Names an assistant, or unnames one.
 *
 * The administrator is not a role this hands out: there is one, decided by
 * `ADMIN_PLEX_ACCOUNT_ID` and enforced by the database. What can be granted here
 * is help, `member` to `assistant` and back. Access itself is not decided here
 * at all: it follows the share on plex.tv.
 */
export async function updateAccountRole(
  accountId: string,
  role: AccountRole,
  actingAccountId: string,
) {
  if (accountId === actingAccountId) {
    throw new BadRequestError("error.badRequest");
  }

  // The administrator is designated by configuration, never promoted from a
  // list, and never demoted from one either.
  if (role === "admin") throw new BadRequestError("error.badRequest");

  const [target] = await db()
    .select({ role: accounts.role })
    .from(accounts)
    .where(eq(accounts.id, accountId))
    .limit(1);
  if (!target) throw new NotFoundError("error.notFound");
  if (target.role === "admin") throw new BadRequestError("error.badRequest");

  // A role change ends no session: the role is read on every request.
  const [row] = await db()
    .update(accounts)
    .set({ role })
    .where(eq(accounts.id, accountId))
    .returning({ id: accounts.id, role: accounts.role });
  if (!row) throw new NotFoundError("error.notFound");

  return row;
}

/** Long enough to say who someone is, short enough to stay on one row. */
export const STAFF_NOTE_MAX = 200;

/**
 * Writes the staff's reminder of who an account is, or erases it.
 *
 * Open to the assistants as well as the administrator: it grants nothing and
 * takes nothing away, it only helps whoever reads the list put a person behind
 * a Plex name. It goes nowhere else: no notification, no member-facing page,
 * and an empty box is how it is taken back.
 */
export async function setStaffNote(accountId: string, note: string | null) {
  const [row] = await db()
    .update(accounts)
    .set({ staffNote: normaliseStaffNote(note) })
    .where(eq(accounts.id, accountId))
    .returning({ id: accounts.id, staffNote: accounts.staffNote });
  if (!row) throw new NotFoundError("error.notFound");
  return row;
}

/** Trimmed, and nothing rather than an empty sentence. */
export function normaliseStaffNote(note: string | null | undefined) {
  return note?.trim() || null;
}
