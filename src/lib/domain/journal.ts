import "server-only";

import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  announcements,
  libraryArrivals,
  libraryItems,
  media,
  mediaRequests,
  requestFollowers,
  votes,
} from "@/lib/db/schema";
import {
  publishedAnnouncements,
  type AnnouncementView,
} from "@/lib/domain/announcements";
import { effectiveProviderId } from "@/lib/domain/library";
import {
  isWithinRetention,
  monthEnd,
  monthKey,
  monthsBack,
  monthStart,
} from "@/lib/months";
import { paginate, type Page } from "@/lib/pagination";
import { posterUrl } from "@/lib/providers/tmdb";

/**
 * The journal: what happened on the server, month by month.
 *
 * A month is what arrived in it and what was said in it, read together. The
 * titles are what keeps the page alive when the staff wrote nothing, so the
 * current month and the one before stand on their arrivals alone; further back
 * a month needs a note, or the journal would turn into a catalogue.
 */

/** Months on one page: a season of the place, whatever each of them holds. */
export const MONTHS_PER_PAGE = 3;

/** As many posters as one row holds. */
const STRIP_SIZE = 10;

/** How many recent months appear with no note of their own. */
const LIVELY_MONTHS = 2;

/** How long a fundraiser stays within reach once other notes came after it. */
const FUNDING_RECENT_DAYS = 45;

export type JournalTitle = {
  kind: "movie" | "tv";
  providerId: string;
  title: string;
  posterUrl: string;
};

export type JournalMonth = {
  /** `2026-12` */
  key: string;
  /** Movies and shows that arrived in the month, newest first. */
  titles: JournalTitle[];
  /**
   * How many arrived in all, or null once the rows behind the count have
   * started to be swept: a total that shrinks with age would be a lie.
   */
  arrivals: number | null;
  notes: AnnouncementView[];
};

/**
 * One page of the journal.
 *
 * Paged by month rather than by note: a month cut in two by a page break would
 * print its name and its posters twice. Notes are ordered by date, so the ones
 * of a run of months are one slice of the feed, found by counting.
 */
export async function journal(
  accountId: string,
  asked: number,
  /** The note already standing at the front of the page. */
  except?: string,
  now: Date = new Date(),
): Promise<{ page: Page; months: JournalMonth[] }> {
  const recent = monthsBack(now, LIVELY_MONTHS);
  const [counts, ...recentTitles] = await Promise.all([
    notesPerMonth(except),
    ...recent.map((key) => titlesOf(key)),
  ]);
  const strips = new Map(
    recent.map((key, index) => [key, recentTitles[index]]),
  );

  const keys = [
    ...new Set([
      ...counts.keys(),
      ...recent.filter((key) => (strips.get(key)?.length ?? 0) > 0),
    ]),
  ].sort((a, b) => b.localeCompare(a));

  const page = paginate(keys.length, asked, MONTHS_PER_PAGE);
  const shown = keys.slice(page.offset, page.offset + page.perPage);

  const notesIn = (months: string[]) =>
    months.reduce((total, key) => total + (counts.get(key) ?? 0), 0);
  const limit = notesIn(shown);

  const [notes, months] = await Promise.all([
    limit > 0
      ? publishedAnnouncements(
          limit,
          accountId,
          notesIn(keys.slice(0, page.offset)),
          except,
        )
      : [],
    Promise.all(
      shown.map(async (key) => ({
        key,
        titles: strips.get(key) ?? (await titlesOf(key)),
        arrivals: isWithinRetention(key, now) ? await arrivalsOf(key) : null,
      })),
    ),
  ]);

  return {
    page,
    months: months.map((month) => ({
      ...month,
      notes: notes.filter(
        (note) => note.publishedAt && monthKey(note.publishedAt) === month.key,
      ),
    })),
  };
}

/**
 * How many notes each month holds, asked in the time zone the page prints its
 * dates in: a note published just after midnight must not be filed under the
 * month before the day it shows.
 */
async function notesPerMonth(except?: string): Promise<Map<string, number>> {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const rows = await db().execute<{ month: string; count: number }>(sql`
    SELECT to_char(${announcements.publishedAt} AT TIME ZONE ${zone}, 'YYYY-MM') AS month,
           count(*)::int AS count
      FROM ${announcements}
     WHERE ${announcements.published}
       AND ${announcements.publishedAt} IS NOT NULL
       ${except ? sql`AND ${announcements.id} <> ${except}::uuid` : sql``}
     GROUP BY 1
  `);
  return new Map(rows.map((row) => [row.month, row.count]));
}

/**
 * The strip of a month: only what can be drawn and opened, and one poster per
 * title however many cuts of it came in.
 */
async function titlesOf(key: string): Promise<JournalTitle[]> {
  const rows = await db()
    .select({
      kind: libraryItems.kind,
      title: libraryItems.title,
      tmdbId: libraryItems.tmdbId,
      cutProviderId: libraryItems.cutProviderId,
      posterPath: libraryItems.posterPath,
    })
    .from(libraryItems)
    .where(
      and(
        inArray(libraryItems.kind, ["movie", "show"]),
        gte(libraryItems.addedAt, monthStart(key)),
        lt(libraryItems.addedAt, monthEnd(key)),
        sql`${libraryItems.posterPath} IS NOT NULL`,
        sql`coalesce(${libraryItems.cutProviderId}, ${libraryItems.tmdbId}) IS NOT NULL`,
      ),
    )
    .orderBy(desc(libraryItems.addedAt))
    .limit(STRIP_SIZE * 2);

  const titles = new Map<string, JournalTitle>();
  for (const row of rows) {
    const providerId = effectiveProviderId(row);
    const poster = posterUrl(row.posterPath);
    if (!providerId || !poster) continue;
    const kind = row.kind === "movie" ? "movie" : "tv";
    const id = `${kind}:${providerId}`;
    if (titles.has(id)) continue;
    titles.set(id, { kind, providerId, title: row.title, posterUrl: poster });
  }
  return [...titles.values()].slice(0, STRIP_SIZE);
}

export async function arrivalsOf(
  key: string,
  kinds: ("movie" | "show" | "episode")[] = ["movie", "show"],
): Promise<number> {
  const [row] = await db()
    .select({ count: sql<number>`count(*)::int` })
    .from(libraryArrivals)
    .where(
      and(
        inArray(libraryArrivals.kind, kinds),
        gte(libraryArrivals.addedAt, monthStart(key)),
        lt(libraryArrivals.addedAt, monthEnd(key)),
      ),
    );
  return row?.count ?? 0;
}

/**
 * The fundraiser a member can still take part in: the newest one, while it is
 * recent. An old one drops out on its own, since nobody marks one as finished.
 */
export async function currentFundraiser(
  accountId: string,
  except?: string,
): Promise<AnnouncementView | null> {
  const [row] = await db()
    .select({
      id: announcements.id,
      // Where the note stands in the feed, which is how it is then read.
      offset: sql<number>`(
        SELECT count(*)::int FROM announcement newer
         WHERE newer.published AND newer.published_at > announcement.published_at)`,
    })
    .from(announcements)
    .where(
      and(
        eq(announcements.published, true),
        eq(announcements.category, "funding"),
        sql`${announcements.publishedAt} > now() - make_interval(days => ${FUNDING_RECENT_DAYS})`,
      ),
    )
    .orderBy(desc(announcements.publishedAt))
    .limit(1);
  if (!row || row.id === except) return null;

  const [note] = await publishedAnnouncements(1, accountId, row.offset);
  return note?.id === row.id ? note : null;
}

export type MemberShare = {
  /** Titles this member asked for that are on the server now. */
  titles: number;
  /** The latest of them, to be seen rather than counted. */
  posters: string[];
  /** Questions this member answered. */
  votes: number;
};

/**
 * What came of this member taking part, for their eyes only.
 *
 * Counted when the page is read and stored nowhere: it is their own requests
 * and their own votes, which Umbra already keeps for them.
 */
export async function memberShare(accountId: string): Promise<MemberShare> {
  const [arrived, [voted]] = await Promise.all([
    db()
      .selectDistinctOn([media.id], {
        posterPath: media.posterPath,
        availableAt: mediaRequests.availableAt,
      })
      .from(requestFollowers)
      .innerJoin(
        mediaRequests,
        eq(mediaRequests.id, requestFollowers.requestId),
      )
      .innerJoin(media, eq(media.id, mediaRequests.mediaId))
      .where(
        and(
          eq(requestFollowers.accountId, accountId),
          eq(mediaRequests.status, "available"),
        ),
      )
      .orderBy(media.id),
    db()
      .select({ count: sql<number>`count(*)::int` })
      .from(votes)
      .where(eq(votes.accountId, accountId)),
  ]);

  return {
    titles: arrived.length,
    posters: arrived
      .sort(
        (a, b) =>
          (b.availableAt?.getTime() ?? 0) - (a.availableAt?.getTime() ?? 0),
      )
      .flatMap((row) => posterUrl(row.posterPath) ?? [])
      .slice(0, 3),
    votes: voted?.count ?? 0,
  };
}
