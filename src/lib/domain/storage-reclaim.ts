import "server-only";

import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  accounts,
  CLOSED_REQUEST_STATUSES,
  libraryItems,
  media,
  mediaRequests,
  requestFollowers,
} from "@/lib/db/schema";
import { storageTree, type StorageTree } from "@/lib/domain/storage";
import {
  indexTitles,
  matchFolder,
  parseFolderName,
  rankTitles,
  shortName,
  titleFolders,
  type TitleFolder,
  type TitleKindFilter,
  type TitleOrder,
} from "@/lib/domain/storage-titles";
import { posterUrl } from "@/lib/providers/tmdb";

/**
 * Where room can be taken back, title by title. Staff only.
 *
 * What a title weighs comes from the last measured tree, and what it costs
 * people from the requests: who asked for it, and when. Whether anybody
 * watched it is not here because Umbra does not know, on purpose (see
 * `AGENTS.md`, rule 5).
 *
 * The tree is one value in the database and the match is by folded name, so
 * the ranking happens here rather than in SQL, and only the rows shown leave
 * the server.
 */

export type StorageTitle = TitleFolder & {
  /** The name the index gives it, or the folder's when it knows none. */
  title: string;
  year: number | null;
  posterUrl: string | null;
  /** The media server's index knows a title by this name. */
  known: boolean;
  /** Whole days on the server, counted here so both renders agree. */
  daysHere: number | null;
  /** Episodes the index holds, for a series it knows. */
  episodes: number | null;
  /** Whoever asked for it, first ask first. */
  requestedBy: string[];
  requestedDaysAgo: number | null;
};

export type StorageTitles = {
  titles: StorageTitle[];
  /** How many there are in this order and filter, shown or not. */
  total: number;
  /** The heaviest of them, which is what every bar is drawn against. */
  heaviestBytes: number;
};

export type StorageTitlesQuery = {
  order: TitleOrder;
  kind: TitleKindFilter;
  limit: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const daysSince = (date: Date | null) =>
  date ? Math.max(0, Math.floor((Date.now() - date.getTime()) / DAY_MS)) : null;

export async function storageTitles(
  { order, kind, limit }: StorageTitlesQuery,
  measured?: StorageTree | null,
): Promise<StorageTitles> {
  const [tree, items, requests] = await Promise.all([
    measured === undefined ? storageTree() : measured,
    db()
      .select({
        ratingKey: libraryItems.ratingKey,
        kind: sql<
          "movie" | "tv"
        >`case when ${libraryItems.kind} = 'movie' then 'movie' else 'tv' end`,
        title: libraryItems.title,
        year: libraryItems.year,
        // The id a re-cut was worked out to be wins, as it does everywhere.
        providerId: sql<
          string | null
        >`coalesce(${libraryItems.cutProviderId}, ${libraryItems.tmdbId})`,
        posterPath: libraryItems.posterPath,
        addedAt: libraryItems.addedAt,
      })
      .from(libraryItems)
      .where(inArray(libraryItems.kind, ["movie", "show"])),
    db()
      .select({
        id: mediaRequests.id,
        kind: media.mediaType,
        providerId: media.providerId,
        createdAt: mediaRequests.createdAt,
      })
      .from(mediaRequests)
      .innerJoin(media, eq(media.id, mediaRequests.mediaId))
      .where(
        and(
          eq(media.provider, "tmdb"),
          notInArray(mediaRequests.status, [...CLOSED_REQUEST_STATUSES]),
        ),
      ),
  ]);
  if (!tree) return { titles: [], total: 0, heaviestBytes: 0 };

  const index = indexTitles(items);
  const asked = new Map(
    requests.map((one) => [`${one.kind}:${one.providerId}`, one]),
  );

  const all = titleFolders(tree.roots).map((folder) => {
    const item = matchFolder(folder, index);
    const request = item?.providerId
      ? asked.get(`${item.kind}:${item.providerId}`)
      : undefined;
    return {
      ...folder,
      kind: item?.kind ?? folder.kind,
      item,
      request,
      addedAt: item?.addedAt ?? null,
      requested: request !== undefined,
    };
  });

  const ranked = rankTitles(all, { order, kind });
  const shown = ranked.slice(0, limit);

  const [followers, episodes] = await Promise.all([
    followersOf(shown.flatMap(({ request }) => request?.id ?? [])),
    episodesOf(
      shown.flatMap(({ item }) => (item?.kind === "tv" ? item.ratingKey : [])),
    ),
  ]);

  return {
    titles: shown.map(({ item, request, ...folder }) => ({
      volume: folder.volume,
      path: folder.path,
      name: folder.name,
      bytes: folder.bytes,
      kind: folder.kind,
      seasons: folder.seasons,
      quality: folder.quality,
      title: item?.title ?? shortName(folder.name),
      year: item ? item.year : parseFolderName(folder.name).year,
      posterUrl: posterUrl(item?.posterPath),
      known: item !== null,
      daysHere: daysSince(folder.addedAt),
      episodes: (item && episodes.get(item.ratingKey)) ?? null,
      requestedBy: (request && followers.get(request.id)) ?? [],
      requestedDaysAgo: daysSince(request?.createdAt ?? null),
    })),
    total: ranked.length,
    heaviestBytes: ranked.reduce((most, one) => Math.max(most, one.bytes), 0),
  };
}

/** The names behind each request, in the order they came. */
async function followersOf(ids: string[]) {
  const names = new Map<string, string[]>();
  if (ids.length === 0) return names;
  const rows = await db()
    .select({ id: requestFollowers.requestId, name: accounts.username })
    .from(requestFollowers)
    .innerJoin(accounts, eq(accounts.id, requestFollowers.accountId))
    .where(inArray(requestFollowers.requestId, ids))
    .orderBy(asc(requestFollowers.createdAt), asc(accounts.username));
  for (const { id, name } of rows)
    names.set(id, [...(names.get(id) ?? []), name]);
  return names;
}

async function episodesOf(ratingKeys: string[]) {
  if (ratingKeys.length === 0) return new Map<string, number>();
  const rows = await db()
    .select({
      show: libraryItems.grandparentRatingKey,
      count: sql<number>`count(*)::int`,
    })
    .from(libraryItems)
    .where(
      and(
        eq(libraryItems.kind, "episode"),
        inArray(libraryItems.grandparentRatingKey, ratingKeys),
      ),
    )
    .groupBy(libraryItems.grandparentRatingKey);
  return new Map(rows.map((row) => [row.show ?? "", row.count]));
}
