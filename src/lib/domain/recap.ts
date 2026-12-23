import "server-only";

import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  lt,
  or,
  sql,
} from "drizzle-orm";

import { db } from "@/lib/db";
import {
  announcements,
  libraryItems,
  media,
  mediaRequests,
  monthlyRecaps,
  polls,
  requestFollowers,
} from "@/lib/db/schema";
import { createAnnouncement } from "@/lib/domain/announcements";
import { arrivalsOf } from "@/lib/domain/journal";
import { effectiveProviderId } from "@/lib/domain/library";
import { activePoll, pollView, type PollView } from "@/lib/domain/polls";
import { accountsForTaste } from "@/lib/domain/taste";
import { ConflictError } from "@/lib/errors";
import { createTranslator } from "@/lib/i18n";
import { serverName } from "@/lib/i18n/server";
import { monthEnd, monthKey, monthName, monthStart } from "@/lib/months";
import { plexLibrary } from "@/lib/providers/plex";
import { tmdbProvider } from "@/lib/providers/tmdb";
import { backdropUrl, posterUrl } from "@/lib/tmdb-images";
import {
  choicesOf,
  countViewers,
  coverOf,
  highlightsOf,
  isForEveryone,
  TITLES_SHOWN,
  MIN_ARRIVALS,
  MIN_VIEWERS,
  questionOf,
  recapDue,
  titleKey,
  VOTE_DAYS,
  type Arrival,
  type Highlight,
  type HighlightKind,
  type RecapFigures,
  type RecapTitle,
} from "@/lib/recap";
import { pollOutcome } from "@/lib/votes";

/**
 * The look back at a month: written by Umbra on the first of the next one, as
 * a note like any other, with a page of its own behind it.
 *
 * It goes out once, or not at all when the month was quiet. The row in
 * `monthly_recap` is what says it went, and it outlives the note: one the staff
 * deleted is not written again on the next pass.
 */

/**
 * Notes are written in one language, the one the staff write theirs in, and so
 * is this one. The page behind it is in the reader's.
 */
const NOTE_LOCALE = "fr";

/** A ceiling on one person's month, as everywhere a history is read. */
const HISTORY_LIMIT = 300;

/** And on the arrivals of a month, for the one the library was imported in. */
const ARRIVALS_READ = 500;

/** Writes and sends the look back that is due. Returns how many went out. */
export async function publishDueRecap(now: Date = new Date()): Promise<number> {
  const month = recapDue(now);
  if (!month) return 0;

  const [done] = await db()
    .select({ month: monthlyRecaps.month })
    .from(monthlyRecaps)
    .where(eq(monthlyRecaps.month, month))
    .limit(1);
  if (done) return 0;

  const arrivals = await arrivalsOf(month);
  const known = (await arrivalsKnown(month)).filter(isForEveryone);
  const titles = known
    .slice(0, TITLES_SHOWN)
    .map(({ kind, providerId, title, posterUrl }) => ({
      kind,
      providerId,
      title,
      posterUrl,
    }));
  // Asked before anything is read from the media server, since this runs on
  // every cycle until the month is told or its time has passed.
  if (arrivals < MIN_ARRIVALS || titles.length < MIN_ARRIVALS) return 0;

  const viewers = await viewersOf(month);
  const [episodes, granted, together, before, asked] = await Promise.all([
    arrivalsOf(month, ["episode"]),
    grantedIn(month),
    mostWatched(viewers),
    recapBefore(month),
    activePoll(),
  ]);
  const figures: RecapFigures = {
    titles,
    cover: await Promise.all(
      coverOf(known, together ? titleKey(together) : undefined).map(
        async (title) =>
          backdropUrl(await backdropOf(title)) ?? title.posterUrl,
      ),
    ),
    arrivals,
    episodes,
    granted,
    together,
    chosen: before.chosen,
    highlights: await pictured(
      highlightsOf(
        month,
        known,
        before.highlights,
        together ? [titleKey(together)] : [],
      ),
    ),
  };

  const t = createTranslator(NOTE_LOCALE, serverName());
  const name = monthName(month, NOTE_LOCALE, monthStart(month)).month;
  // One question at a time, and the one the staff asked comes first.
  const choices = asked ? [] : choicesOf(titles, viewers);

  try {
    await createAnnouncement(
      {
        title: t("recap.title", { month: name }),
        content: [
          t("recap.arrivals", { count: arrivals }),
          granted > 0 ? t("recap.granted", { count: granted }) : null,
        ]
          .filter(Boolean)
          .join(" "),
        category: "content",
        published: true,
        poll:
          choices.length > 0
            ? {
                question: t(`recap.question.${questionOf(month)}`, {
                  month: name.toLowerCase(),
                }),
                options: choices,
                endsAt: new Date(now.getTime() + VOTE_DAYS * 86_400_000),
              }
            : null,
      },
      async (tx, announcementId) => {
        await tx
          .insert(monthlyRecaps)
          .values({ month, announcementId, figures });
      },
    );
  } catch (error) {
    // The month is the primary key: whoever wrote it first has told everyone.
    if (error instanceof ConflictError) return 0;
    throw error;
  }
  return 1;
}

/**
 * How many people watched each title in the month.
 *
 * The histories are read, counted and dropped here, like the taste profile's
 * (ADR 0007): what leaves this function is a number per title. One person whose
 * history cannot be read is left out; when none can, the media server is away
 * and the look back waits for the next pass.
 */
async function viewersOf(month: string): Promise<Map<string, number>> {
  const people = await accountsForTaste();
  const watched: Set<string>[] = [];
  let failure: unknown = null;
  for (const { plexAccountId } of people) {
    try {
      const events = await plexLibrary.watchHistory({
        plexAccountId,
        since: monthStart(month),
        until: monthEnd(month),
        limit: HISTORY_LIMIT,
      });
      watched.push(
        new Set(
          events.map((event) => event.grandparentRatingKey ?? event.ratingKey),
        ),
      );
    } catch (error) {
      failure = error;
    }
  }
  if (failure && watched.length === 0) throw failure;

  // From server keys to titles, so two cuts of a film are one film.
  const keys = [...new Set(watched.flatMap((titles) => [...titles]))];
  if (keys.length === 0) return new Map();
  const rows = await db()
    .select({
      ratingKey: libraryItems.ratingKey,
      kind: libraryItems.kind,
      tmdbId: libraryItems.tmdbId,
      cutProviderId: libraryItems.cutProviderId,
    })
    .from(libraryItems)
    .where(
      and(
        inArray(libraryItems.ratingKey, keys),
        inArray(libraryItems.kind, ["movie", "show"]),
      ),
    );
  const known = new Map<string, string>();
  for (const row of rows) {
    const providerId = effectiveProviderId(row);
    if (!providerId) continue;
    const kind = row.kind === "movie" ? "movie" : "tv";
    known.set(row.ratingKey, titleKey({ kind, providerId }));
  }
  return countViewers(
    watched.map(
      (titles) => new Set([...titles].flatMap((key) => known.get(key) ?? [])),
    ),
  );
}

/**
 * What the most people watched, with what it takes to give it a scene. The next
 * one down when the first is not for everyone or cannot be drawn.
 */
async function mostWatched(
  viewers: Map<string, number>,
): Promise<RecapFigures["together"]> {
  const ranked = [...viewers]
    .filter(([, count]) => count >= MIN_VIEWERS)
    .sort((a, b) => b[1] - a[1]);
  for (const [key, count] of ranked) {
    const scene = await togetherScene(key, count);
    if (scene) return scene;
  }
  return null;
}

async function togetherScene(
  key: string,
  viewers: number,
): Promise<RecapFigures["together"]> {
  const [kind, providerId] = key.split(":") as ["movie" | "tv", string];
  const [row] = await db()
    .select({
      title: libraryItems.title,
      posterPath: libraryItems.posterPath,
      genreIds: libraryItems.genreIds,
      voteAverage: libraryItems.voteAverage,
      voteCount: libraryItems.voteCount,
    })
    .from(libraryItems)
    .where(
      and(
        eq(libraryItems.kind, kind === "movie" ? "movie" : "show"),
        or(
          eq(libraryItems.cutProviderId, providerId),
          eq(libraryItems.tmdbId, providerId),
        ),
        isNotNull(libraryItems.posterPath),
      ),
    )
    .limit(1);
  const poster = posterUrl(row?.posterPath);
  if (!row || !poster || !isForEveryone({ kind, ...row })) return null;

  // The picture and the trailer are a nicety: without them the scene falls
  // back on the poster, and the month is told all the same.
  const title = { kind, providerId, title: row.title, posterUrl: poster };
  const [backdropPath, trailer] = await Promise.all([
    backdropOf(title),
    tmdbProvider.trailer(kind, providerId, NOTE_LOCALE).catch(() => null),
  ]);
  return {
    ...title,
    viewers,
    backdropPath,
    trailer,
  };
}

async function grantedIn(month: string): Promise<number> {
  const [row] = await db()
    .select({ count: sql<number>`count(*)::int` })
    .from(mediaRequests)
    .where(
      and(
        gte(mediaRequests.availableAt, monthStart(month)),
        lt(mediaRequests.availableAt, monthEnd(month)),
      ),
    );
  return row?.count ?? 0;
}

/** A title's still. A nicety, so a provider that is away only means none. */
async function backdropOf(title: RecapTitle): Promise<string | null> {
  const details = await tmdbProvider
    .details(title.kind, title.providerId, NOTE_LOCALE)
    .catch(() => null);
  return details?.backdropPath ?? null;
}

/** Scenes about one title get its picture. Without one they stand on black. */
function pictured(highlights: Highlight[]): Promise<Highlight[]> {
  return Promise.all(
    highlights.map(async (highlight) => {
      const [title, ...others] = highlight.titles;
      if (others.length > 0) return highlight;
      return { ...highlight, backdropPath: await backdropOf(title) };
    }),
  );
}

/** The arrivals of the month with what the index knows of each. */
async function arrivalsKnown(month: string): Promise<Arrival[]> {
  const rows = await db()
    .select({
      kind: libraryItems.kind,
      title: libraryItems.title,
      tmdbId: libraryItems.tmdbId,
      cutProviderId: libraryItems.cutProviderId,
      posterPath: libraryItems.posterPath,
      year: libraryItems.year,
      runtime: libraryItems.runtime,
      language: libraryItems.originalLanguage,
      voteAverage: libraryItems.voteAverage,
      voteCount: libraryItems.voteCount,
      genreIds: libraryItems.genreIds,
    })
    .from(libraryItems)
    .where(
      and(
        inArray(libraryItems.kind, ["movie", "show"]),
        gte(libraryItems.addedAt, monthStart(month)),
        lt(libraryItems.addedAt, monthEnd(month)),
        isNotNull(libraryItems.posterPath),
      ),
    )
    .orderBy(desc(libraryItems.addedAt))
    .limit(ARRIVALS_READ);

  const arrivals = new Map<string, Arrival>();
  for (const { kind, tmdbId, cutProviderId, posterPath, ...known } of rows) {
    const providerId = effectiveProviderId({ tmdbId, cutProviderId });
    const poster = posterUrl(posterPath);
    if (!providerId || !poster) continue;
    const title = {
      ...known,
      kind: kind === "movie" ? ("movie" as const) : ("tv" as const),
      providerId,
      posterUrl: poster,
    };
    if (!arrivals.has(titleKey(title))) arrivals.set(titleKey(title), title);
  }
  return [...arrivals.values()];
}

/**
 * What the look back before this one leaves to it: what members chose in its
 * question, and the scenes it was told with, so this one is told with others.
 */
async function recapBefore(
  month: string,
): Promise<{ chosen: string[]; highlights: HighlightKind[] }> {
  const before = monthStart(month);
  before.setMonth(before.getMonth() - 1);
  const [row] = await db()
    .select({ figures: monthlyRecaps.figures, pollId: polls.id })
    .from(monthlyRecaps)
    .leftJoin(polls, eq(polls.announcementId, monthlyRecaps.announcementId))
    .where(eq(monthlyRecaps.month, monthKey(before)))
    .limit(1);
  if (!row) return { chosen: [], highlights: [] };
  const view = row.pollId ? await pollView(row.pollId) : null;
  return {
    chosen: view?.closed
      ? pollOutcome(view).winners.map(({ label }) => label)
      : [],
    highlights: row.figures.highlights.map(({ kind }) => kind),
  };
}

export type RecapView = {
  month: string;
  figures: RecapFigures;
  announcementId: string;
  poll: PollView | null;
  /**
   * What this member had asked for and got in the month. Read for the page and
   * for their eyes only: it is their own requests, already kept for them.
   */
  yours: RecapFigures["titles"];
};

/** One month, for one member. Null when it was never told, or was taken back. */
export async function recapOf(
  month: string,
  accountId: string,
): Promise<RecapView | null> {
  const [row] = await db()
    .select({
      figures: monthlyRecaps.figures,
      announcementId: announcements.id,
      pollId: polls.id,
    })
    .from(monthlyRecaps)
    .innerJoin(
      announcements,
      eq(announcements.id, monthlyRecaps.announcementId),
    )
    .leftJoin(polls, eq(polls.announcementId, announcements.id))
    .where(
      and(eq(monthlyRecaps.month, month), eq(announcements.published, true)),
    )
    .limit(1);
  if (!row) return null;

  const [poll, yours] = await Promise.all([
    row.pollId ? pollView(row.pollId, accountId) : null,
    grantedTo(accountId, month),
  ]);
  return {
    month,
    figures: row.figures,
    announcementId: row.announcementId,
    poll,
    yours,
  };
}

async function grantedTo(
  accountId: string,
  month: string,
): Promise<RecapFigures["titles"]> {
  const rows = await db()
    .select({
      kind: media.mediaType,
      providerId: media.providerId,
      title: media.title,
      posterPath: media.posterPath,
    })
    .from(requestFollowers)
    .innerJoin(mediaRequests, eq(mediaRequests.id, requestFollowers.requestId))
    .innerJoin(media, eq(media.id, mediaRequests.mediaId))
    .where(
      and(
        eq(requestFollowers.accountId, accountId),
        gte(mediaRequests.availableAt, monthStart(month)),
        lt(mediaRequests.availableAt, monthEnd(month)),
      ),
    )
    .orderBy(desc(mediaRequests.availableAt));

  // Two seasons asked for apart are one show here.
  const titles = new Map<string, RecapFigures["titles"][number]>();
  for (const { posterPath, ...title } of rows) {
    const poster = posterUrl(posterPath);
    if (poster) titles.set(titleKey(title), { ...title, posterUrl: poster });
  }
  return [...titles.values()];
}
