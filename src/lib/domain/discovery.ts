import "server-only";

import { and, desc, eq, inArray, isNotNull, or } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/lib/db";
import {
  accounts,
  libraryItems,
  media,
  mediaRequests,
  requestFollowers,
  type MediaType,
} from "@/lib/db/schema";
import {
  type CatalogResult,
  decorate,
  titlePlexLinks,
} from "@/lib/domain/catalog";
import {
  availableByProviderIds,
  type IndexFilters,
  randomAvailableByGenres,
  type RecentItem,
} from "@/lib/domain/library";
import { animeListing } from "@/lib/domain/anime-listing";
import { similarTitles } from "@/lib/domain/similar";
import { isAnimeQuery } from "@/lib/discovery/anime";
import { HISTORY_LIMIT, topGenres, WINDOW_DAYS } from "@/lib/domain/taste";
import {
  blend,
  keyOf,
  type SeedAnswer,
  seedsFrom,
  type SeedTitle,
  worthSuggesting,
} from "@/lib/discovery/blend";
import { type Candidate, draw, scoreOf } from "@/lib/discovery/rank";
import {
  discoverQueriesFor,
  everyMood,
  matchesQuery,
  matchesCommitment,
  type Mood,
  type PickerChoice,
} from "@/lib/discovery/moods";
import type {
  DiscoverQuery,
  MediaKind,
  MediaSummary,
} from "@/lib/providers/metadata";
import { plexLibrary } from "@/lib/providers/plex";
import { RATING_FLOOR, tmdbProvider } from "@/lib/providers/tmdb";

/**
 * The shelves.
 *
 * Every one of them is a provider listing decorated with what Umbra knows, so a
 * card always says whether the title is here, already asked for, or absent. The
 * point of the page is that browsing and asking are the same gesture.
 *
 * Two rules hold this together. Nothing is cached here: the gateway owns the
 * response cache and this project does not get a second one. And nothing throws:
 * a listing that fails comes back empty, so one refused call costs a rail rather
 * than the page.
 */

/**
 * How deep a roll is allowed to reach in each listing. The narrowest mood holds
 * a handful of pages once the vote floor is applied, so these stay small enough
 * that most rolls land on a page that exists.
 */
const RATED_PAGES = 5;
const POPULAR_PAGES = 4;

/** Popularity alone brings up what nobody has judged yet. */
const POPULAR_VOTES: Record<MediaKind, number> = { movie: 400, tv: 200 };

/** How many pages of a keyword are read to know what the server holds of it. */
const KEYWORD_PAGES = 5;

/** How many titles of the library a roll considers before ranking them. */
const LIBRARY_POOL = 60;

/** How far back "already seen" reaches. Longer than the taste window: a film
    seen last winter is still a film seen. Read live and dropped, like it. */
const SEEN_DAYS = 365;
const SEEN_LIMIT = 2000;

/** Below this, a half of the picker reads as a mistake rather than a selection. */
const THIN = 3;

/** The floor a narrow mood falls back to before it comes back nearly empty. */
const RELAXED_VOTES = 100;

export type Shelf = {
  key: string;
  items: CatalogResult[];
};

async function quietly(
  work: () => Promise<MediaSummary[]>,
): Promise<CatalogResult[]> {
  try {
    return await decorate(await work());
  } catch (error) {
    console.warn("[discovery] shelf unavailable", error);
    return [];
  }
}

export const trendingShelf = cache(async function trendingShelf(
  language?: string,
): Promise<CatalogResult[]> {
  return quietly(() => tmdbProvider.trending(language));
});

export const upcomingShelf = cache(async function upcomingShelf(
  language?: string,
): Promise<CatalogResult[]> {
  return quietly(() => tmdbProvider.upcoming("movie", language));
});

export const airingShelf = cache(async function airingShelf(
  language?: string,
): Promise<CatalogResult[]> {
  return quietly(() => tmdbProvider.upcoming("tv", language));
});

/**
 * Recommendations seeded on something the member asked for themselves.
 *
 * Personal without being intrusive: it reads one row this person created, not
 * what they watched. When there is no request yet, there is no shelf, and the
 * empty state on the page says what to do about it.
 */
export const becauseYouAsked = cache(async function becauseYouAsked(
  accountId: string,
  language?: string,
): Promise<{ seed: string; items: CatalogResult[] } | null> {
  const [seed] = await db()
    .select({
      providerId: media.providerId,
      mediaType: media.mediaType,
      title: media.title,
    })
    .from(requestFollowers)
    .innerJoin(mediaRequests, eq(mediaRequests.id, requestFollowers.requestId))
    .innerJoin(media, eq(media.id, mediaRequests.mediaId))
    .where(eq(requestFollowers.accountId, accountId))
    .orderBy(desc(requestFollowers.createdAt))
    .limit(1);

  if (!seed) return null;
  // The provider's list carries no floor of its own, and this shelf is Umbra
  // putting titles forward, so it is held to the same bar as the others.
  const items = await quietly(async () =>
    (await similarTitles(seed.mediaType, seed.providerId, language)).filter(
      (item) => worthSuggesting(item, RATING_FLOOR),
    ),
  );
  return items.length > 0 ? { seed: seed.title, items } : null;
});

/**
 * The shelf shaped by what the member watched.
 *
 * Seeded on titles: the last few things watched, each asked what goes with it,
 * the answers merged by `blend` (see `@/lib/discovery/blend`). The history is
 * read live and dropped with the render, like the followed shows on the home
 * page, and the page never explains itself with a title.
 *
 * Every seed is one provider call, answered by the gateway's cache for hours
 * after the first. When the history yields nothing, because the server did not
 * answer or nothing was watched, the genre profile answers instead: it is kept
 * by the sync and is the last thing known without asking the server.
 */
export const forYouShelf = cache(async function forYouShelf(
  accountId: string,
  language?: string,
): Promise<CatalogResult[]> {
  const [personal, queries] = await Promise.all([
    personalAnswers(accountId, language),
    familiarQueries(accountId),
  ]);
  if (!personal) return genreShelf(queries, language);

  const shelf = blend(personal.answers, {
    watched: personal.watched,
    ratingFloor: RATING_FLOOR,
    accepts: (item) => queries.some((query) => matchesQuery(item, query)),
  });
  if (shelf.length === 0)
    return genreShelf(queries, language, personal.watched);
  return quietly(async () => shelf);
});

/**
 * The provider's answers for one member's recent titles, or nothing when the
 * history yields no seed. Memoised per render: the shelf and the picker both
 * ask, and this is request-scoped deduplication rather than a cache tier.
 */
const personalAnswers = cache(async function personalAnswers(
  accountId: string,
  language?: string,
): Promise<{ answers: SeedAnswer[]; watched: Set<string> } | null> {
  const { history, watched } = await recentTitles(accountId);
  const seeds = seedsFrom(history);
  if (seeds.length === 0) return null;

  const answers = await Promise.all(
    seeds.map(async (seed) => ({
      seed,
      items: await rows(() =>
        similarTitles(seed.kind, seed.providerId, language),
      ),
    })),
  );
  return { answers, watched };
});

/**
 * Everything the seeds proposed, ranked, with no card limit per seed: the
 * picker filters it by mood afterwards, and a cap applied before the filter
 * would throw away exactly the titles the mood was looking for.
 */
async function personalRanking(
  accountId: string,
  language?: string,
): Promise<MediaSummary[]> {
  const personal = await personalAnswers(accountId, language);
  if (!personal) return [];
  return blend(personal.answers, {
    watched: personal.watched,
    ratingFloor: RATING_FLOOR,
    size: Number.POSITIVE_INFINITY,
    perSeed: Number.POSITIVE_INFINITY,
  });
}

/**
 * What one member watched in the profile window, as provider titles.
 *
 * Ordered most recent first, an episode standing for its show. Titles the index
 * has no provider id for are dropped: nothing can be asked about them. The list
 * lives for the length of one render.
 */
export async function recentTitles(
  accountId: string,
  days = WINDOW_DAYS,
  limit = HISTORY_LIMIT,
): Promise<{ history: SeedTitle[]; watched: Set<string> }> {
  const empty = { history: [], watched: new Set<string>() };
  const [account] = await db()
    .select({ plexAccountId: accounts.plexAccountId })
    .from(accounts)
    .where(eq(accounts.id, accountId))
    .limit(1);
  if (!account) return empty;

  let keys: string[];
  try {
    const events = await plexLibrary.watchHistory({
      plexAccountId: account.plexAccountId,
      since: new Date(Date.now() - days * 24 * 60 * 60 * 1000),
      limit,
    });
    keys = events.map((event) => event.grandparentRatingKey ?? event.ratingKey);
  } catch (error) {
    console.warn("[discovery] watch history unavailable", error);
    return empty;
  }
  if (keys.length === 0) return empty;

  const found = await db()
    .select({
      ratingKey: libraryItems.ratingKey,
      kind: libraryItems.kind,
      tmdbId: libraryItems.tmdbId,
      cutProviderId: libraryItems.cutProviderId,
    })
    .from(libraryItems)
    .where(
      and(
        inArray(libraryItems.ratingKey, [...new Set(keys)]),
        inArray(libraryItems.kind, ["movie", "show"]),
        // A re-cut the server matched to nothing still has the id Umbra
        // worked out for it.
        or(
          isNotNull(libraryItems.tmdbId),
          isNotNull(libraryItems.cutProviderId),
        ),
      ),
    );

  const byKey = new Map(
    found.map((row) => [
      row.ratingKey,
      {
        kind: (row.kind === "movie" ? "movie" : "tv") as MediaKind,
        // A re-cut, matched to the wrong series or to none, was watched as
        // the series it really is.
        providerId: row.cutProviderId ?? (row.tmdbId as string),
      },
    ]),
  );
  const history = keys
    .map((key) => byKey.get(key))
    .filter((title): title is SeedTitle => title !== undefined);

  return { history, watched: new Set(history.map(keyOf)) };
}

/** A listing that fails comes back empty, undecorated. */
async function rows(
  work: () => Promise<MediaSummary[]>,
): Promise<MediaSummary[]> {
  try {
    return await work();
  } catch (error) {
    console.warn("[discovery] recommendations unavailable", error);
    return [];
  }
}

/**
 * The shelf the genre profile feeds, when the history cannot seed one.
 *
 * It asks for both kinds and interleaves them.
 */
async function genreShelf(
  queries: DiscoverQuery[],
  language?: string,
  watched = new Set<string>(),
): Promise<CatalogResult[]> {
  const [movies, shows] = await Promise.all(
    queries.map((query) =>
      quietly(async () =>
        (await tmdbProvider.discoverBy({ ...query, language })).filter(
          (item) => !watched.has(keyOf(item)),
        ),
      ),
    ),
  );

  return interleave(movies, shows).slice(0, 18);
}

/** Shared comfort zone for the personal shelf and the surprise shortcut. */
async function familiarQueries(accountId: string): Promise<DiscoverQuery[]> {
  return Promise.all(
    (["movie", "tv"] as const).map(async (kind) => ({
      kind,
      genreIds: await topGenres(accountId, kind),
      sortBy: "rating" as const,
    })),
  );
}

/** What is said about the first pick, beyond what its card already carries. */
export type Lead = {
  kind: MediaKind;
  providerId: string;
  overview: string | null;
  backdropUrl: string | null;
  runtime: number | null;
  genres: string[];
  plex: { web: string; app: string } | null;
};

export type GuidedSelection = {
  lead: Lead | null;
  /** Already here: the evening can start now. */
  tonight: (Omit<RecentItem, "kind"> & { kind: MediaKind })[];
  /** Not here: worth asking for. */
  ideas: CatalogResult[];
};

/**
 * The answer to "I do not know what to watch".
 *
 * Half of it is drawn from the server, so there is something to press play on
 * straight away, and half from the provider, so there is something to ask for.
 * Both halves come from the same four closed answers, and neither of them ever
 * involved typing a word.
 */
export async function guidedSelection(
  choice: PickerChoice,
  language?: string,
  accountId?: string,
  surprise = false,
  excluded = new Set<string>(),
): Promise<GuidedSelection> {
  const queries =
    surprise && accountId
      ? await familiarQueries(accountId)
      : discoverQueriesFor(choice);
  const [personal, seen] = accountId
    ? await Promise.all([
        personalRanking(accountId, language),
        recentTitles(accountId, SEEN_DAYS, SEEN_LIMIT).then(
          ({ watched }) => watched,
        ),
      ])
    : [[], new Set<string>()];
  const rankOf = new Map(personal.map((item, rank) => [keyOf(item), rank]));

  /*
   * Each half starts from the member and is completed by the mood.
   *
   * The ranking built from what they watched is filtered by the four answers:
   * what passes is a title that fits the evening and resembles their taste,
   * which is the best answer the picker can give. When it runs short, a quiet
   * week or a mood far from their habits, the mood listing and the library fill
   * the rest. All of it is then ranked together, so what completes a selection
   * never pushes out what fits it better, and nothing already seen comes back.
   */
  const halves = await Promise.all(
    queries.map(async (query) => {
      const moods = surprise ? ["any" as const] : choice.moods;
      const tasteGenres = accountId
        ? await topGenres(accountId, query.kind)
        : [];
      const year = new Date().getFullYear();
      const scored = <T extends Candidate & { providerId: string | null }>(
        items: T[],
      ) =>
        items
          .map((item) => ({
            item,
            score: scoreOf(
              item,
              rankOf.get(`${query.kind}:${item.providerId}`) ?? null,
              { kind: query.kind, moods, tasteGenres, year },
            ),
          }))
          .sort((a, b) => b.score - a.score);
      const best = <T extends Candidate & { providerId: string | null }>(
        items: T[],
      ) => scored(items).map(({ item }) => item);
      const unseen = <T extends { providerId: string | null }>(items: T[]) =>
        items.filter((item) => !seen.has(`${query.kind}:${item.providerId}`));
      const fits = personal.filter((item) =>
        matchesQuery(item, { ...query, runtimeLte: undefined }),
      );
      const excludedIds = [...excluded]
        .filter((key) => key.startsWith(`${query.kind}:`))
        .map((key) => key.slice(key.indexOf(":") + 1));
      const indexFilters: IndexFilters = {
        releasedFrom: query.releasedFrom,
        releasedTo: query.releasedTo,
        originalLanguage: query.originalLanguage,
        excludeOriginalLanguages: query.excludeOriginalLanguages,
        runtimeLte: query.kind === "movie" ? query.runtimeLte : undefined,
      };
      const [onServer, random, reusableRandom, rolled, fitting] =
        await Promise.all([
          availableByProviderIds(
            query.kind,
            fits.map((item) => item.providerId),
          ),
          query.keyword
            ? Promise.resolve([])
            : randomAvailableByGenres(
                query.kind,
                query.genreIds ?? [],
                LIBRARY_POOL,
                query.excludeGenreIds ?? [],
                query.requireGenreIds ?? [],
                excludedIds,
                indexFilters,
              ),
          query.keyword || excludedIds.length === 0
            ? Promise.resolve([])
            : randomAvailableByGenres(
                query.kind,
                query.genreIds ?? [],
                LIBRARY_POOL,
                query.excludeGenreIds ?? [],
                query.requireGenreIds ?? [],
                [],
                indexFilters,
              ),
          rolledPage(query, moods, language, excluded),
          quietly(async () => fits),
        ]);

      // Details are checked before either half is cut down to its display size.
      const commitment = choice.commitment ?? "any";
      const asksLanguage =
        query.originalLanguage !== undefined ||
        Boolean(query.excludeOriginalLanguages?.length);
      const asksRuntime =
        query.kind === "movie" && query.runtimeLte !== undefined;
      const asksSeasons = query.kind === "tv" && commitment !== "any";
      // An empty language is the provider not saying, and an unknown detail
      // never answers a question that was asked.
      const matchesLanguage = (
        item: { originalLanguage?: string | null } | undefined,
      ) => {
        const spoken = item?.originalLanguage || null;
        if (!spoken) return !asksLanguage;
        return (
          (!query.originalLanguage || spoken === query.originalLanguage) &&
          !query.excludeOriginalLanguages?.includes(spoken)
        );
      };
      const fitsRuntime = (runtime: number | null | undefined) =>
        !asksRuntime ||
        (typeof runtime === "number" &&
          runtime > 0 &&
          runtime <= (query.runtimeLte ?? Number.POSITIVE_INFINITY));

      /*
       * What is already known about a title answers without a call.
       *
       * Every details call counts against the quota the gateway keeps for the
       * provider, and a selection spending one per candidate would have a burst
       * of them refused mid-selection: each refused title falls out, and a half
       * comes back with two cards. So the index answers for what the server
       * holds, the provider's own listing answers for what it filtered itself,
       * and a call is only made for what neither of them knows, or for the
       * seasons of a series, which nothing else carries.
       */
      type Known = { language: boolean | null; runtime: boolean | null };
      const fromIndex = (item: RecentItem): Known => ({
        language: !asksLanguage
          ? true
          : item.originalLanguage == null
            ? null
            : matchesLanguage(item),
        runtime: !asksRuntime
          ? true
          : item.runtime == null
            ? null
            : fitsRuntime(item.runtime),
      });
      const eligible = async <T extends { providerId: string | null }>(
        items: T[],
        known: (item: T) => Known,
      ): Promise<T[]> => {
        const verdicts = new Map<T, boolean>();
        const unknown: T[] = [];
        for (const item of items) {
          const facts = known(item);
          if (
            !item.providerId ||
            facts.language === false ||
            facts.runtime === false
          )
            verdicts.set(item, false);
          else if (
            asksSeasons ||
            facts.language === null ||
            facts.runtime === null
          )
            unknown.push(item);
          else verdicts.set(item, true);
        }
        // Bound work and concurrency; Janus owns response caching and retries.
        for (
          let offset = 0;
          offset < Math.min(unknown.length, 24);
          offset += 4
        ) {
          const batch = unknown.slice(offset, offset + 4);
          const checks = await Promise.all(
            batch.map(async (item) => {
              try {
                if (query.kind === "tv") {
                  const details = await tmdbProvider.seriesDetails(
                    item.providerId!,
                    language,
                  );
                  return (
                    matchesLanguage(details.summary) &&
                    matchesCommitment(details, commitment)
                  );
                }
                const details = await tmdbProvider.details(
                  "movie",
                  item.providerId!,
                  language,
                );
                return matchesLanguage(details) && fitsRuntime(details.runtime);
              } catch (error) {
                console.warn("[discovery] picker details unavailable", error);
                return false;
              }
            }),
          );
          batch.forEach((item, index) => verdicts.set(item, checks[index]));
        }
        return items.filter((item) => verdicts.get(item) === true);
      };
      const listedOnServer = await availableByProviderIds(
        query.kind,
        rolled.items.map((item) => item.providerId),
      );
      // The ideas were all held to the language already: the personal ranking
      // by `matchesQuery`, the listings by the provider or by being anime. The
      // runtime is only vouched for by a listing the provider filtered.
      const filtered = new Set(
        rolled.filtered ? rolled.items.map((item) => item.providerId) : [],
      );
      const [eligibleServer, eligibleReusable, eligibleIdeas] =
        await Promise.all([
          // Best first, since only the first few of the unknown are checked.
          eligible(
            best(
              unseen(
                uniqueBy(
                  [...onServer, ...listedOnServer, ...random],
                  (item) => item.ratingKey,
                ),
              ),
            ),
            fromIndex,
          ),
          eligible(best(unseen(reusableRandom)), fromIndex),
          eligible(
            best(
              unseen(
                uniqueBy(
                  [...fitting, ...rolled.items],
                  (item) => item.providerId,
                ),
              ),
            ),
            (item) => ({
              language: true,
              runtime: !asksRuntime || filtered.has(item.providerId) || null,
            }),
          ),
        ]);
      const skipped = (item: { providerId: string | null }) =>
        excluded.has(`${query.kind}:${item.providerId}`);
      const withKind = ({
        item,
        score,
      }: {
        item: RecentItem;
        score: number;
      }) => ({ item: { ...item, kind: query.kind }, score });

      return {
        tonight: draw(
          scored(
            eligibleServer.filter((item) => item.providerId && !skipped(item)),
          ),
          PICKS_PER_SECTION,
        ).map(withKind),
        skippedTonight: draw(
          scored(
            uniqueBy(
              [...eligibleServer, ...eligibleReusable],
              (item) => item.ratingKey,
            ).filter((item) => item.providerId && skipped(item)),
          ),
          PICKS_PER_SECTION,
        ).map(withKind),
        ideas: draw(
          scored(
            eligibleIdeas.filter(
              (item) => item.availability === "absent" && !skipped(item),
            ),
          ),
          PICKS_PER_SECTION,
        ),
      };
    }),
  );

  // Nothing is substituted when the server holds nothing for this mood. Unrelated
  // titles drawn at random under a heading that answers a question they were
  // not chosen for is worse than an empty half: it reads as the answer, and it
  // is what made "make me laugh" reply with a horror film. The picker shows the
  // half it has.
  const tonight = uniqueBy(
    mix(halves.map((half) => half.tonight)),
    (item) => item.ratingKey,
  ).slice(0, PICKS_PER_SECTION);
  if (tonight.length < PICKS_PER_SECTION) {
    tonight.push(
      ...uniqueBy(
        mix(halves.map((half) => half.skippedTonight)),
        (item) => item.ratingKey,
      )
        .filter(
          (item) =>
            !tonight.some((current) => current.ratingKey === item.ratingKey),
        )
        .slice(0, PICKS_PER_SECTION - tonight.length),
    );
  }
  const ideas = uniqueBy(
    mix(halves.map((half) => half.ideas)),
    (item) => `${item.kind}:${item.providerId}`,
  ).slice(0, PICKS_PER_SECTION);

  return { lead: await leadOf(tonight, ideas, language), tonight, ideas };
}

/**
 * The first answer, with enough said about it to decide.
 *
 * Six posters side by side hand the question back to whoever asked it. So the
 * best pick, one that can be played tonight when there is one, comes with its
 * picture, its story and its length. One details call, answered by the
 * gateway's cache most of the time; when it fails the posters still stand.
 */
async function leadOf(
  tonight: GuidedSelection["tonight"],
  ideas: CatalogResult[],
  language?: string,
): Promise<Lead | null> {
  const first = tonight[0] ?? ideas[0];
  if (!first?.providerId) return null;
  const { kind, providerId } = first;
  try {
    const [details, plex] = await Promise.all([
      tmdbProvider.details(kind, providerId, language),
      tonight[0] ? titlePlexLinks(kind, providerId) : null,
    ]);
    return {
      kind,
      providerId,
      overview: details.overview,
      backdropUrl: details.backdropPath
        ? `https://image.tmdb.org/t/p/w1280${details.backdropPath}`
        : null,
      runtime: details.runtime ?? null,
      genres: (details.genres ?? []).slice(0, 3).map((genre) => genre.name),
      plex,
    };
  } catch (error) {
    console.warn("[discovery] lead details unavailable", error);
    return null;
  }
}

/** Both sections offer the same number of choices when enough titles qualify. */
const PICKS_PER_SECTION = 6;

function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = key(item);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * What the provider lists for the answers, from pages picked at random so a
 * second roll is a second answer rather than the same six cards.
 *
 * A narrow mood has few pages, and asking past the last one returns nothing at
 * all: rather than hand back an empty picker, the first page answers instead.
 *
 * `filtered` says the provider applied the query itself, runtime included, so
 * its rows need no second look. MAL's ranking knows no runtime.
 */
async function rolledPage(
  query: DiscoverQuery,
  moods: Mood[],
  language?: string,
  excluded = new Set<string>(),
): Promise<{ items: CatalogResult[]; filtered: boolean }> {
  const unseen = (items: CatalogResult[]) =>
    items.filter((item) => !excluded.has(`${item.kind}:${item.providerId}`));
  const listed = (items: CatalogResult[]) => ({ items, filtered: true });

  // Anime are drawn from MAL's ranking, where the mood reads finer genres and
  // the score is given by people who watch anime. Short or failed, it hands
  // over to the TMDB roll below.
  if (isAnimeQuery(query)) {
    const anime = unseen(
      await quietly(() => animeListing({ ...query, language }, excluded)),
    );
    if (anime.length >= THIN) return { items: anime, filtered: false };
  }

  const page = (pages: number) => 1 + Math.floor(Math.random() * pages);
  const ask = (extra: Partial<DiscoverQuery>) =>
    quietly(() => tmdbProvider.discoverBy({ ...query, language, ...extra }));

  // A keyword is the provider's alone: the index has no column for it, so the
  // listing is also the only way to know what the server holds of it. It is
  // read deep enough to find some.
  if (query.keyword) {
    const pages = await Promise.all(
      Array.from({ length: KEYWORD_PAGES }, (_, index) =>
        ask({
          page: index + 1,
          sortBy: "popularity",
          voteCountGte: RELAXED_VOTES,
        }),
      ),
    );
    return listed(unseen(uniqueBy(pages.flat(), (item) => item.providerId)));
  }

  // Two readings of the same question: the best rated, which on its own is the
  // same canon every evening, and what people are actually watching.
  // Several moods at once are asked a third time, for what is all of them.
  const together = everyMood(query, moods);
  const [both, rated, popular] = await Promise.all([
    together
      ? quietly(() =>
          tmdbProvider.discoverBy({
            ...together,
            language,
            sortBy: "popularity",
            voteCountGte: POPULAR_VOTES[query.kind],
          }),
        )
      : [],
    ask({ page: page(RATED_PAGES) }),
    ask({
      page: page(POPULAR_PAGES),
      sortBy: "popularity",
      voteCountGte: POPULAR_VOTES[query.kind],
    }),
  ]);
  const rolled = unseen(
    uniqueBy([...both, ...rated, ...popular], (item) => item.providerId),
  );
  if (rolled.length >= PICKS_PER_SECTION) return listed(rolled);

  const first = uniqueBy(
    [...rolled, ...unseen(await ask({ page: 1 }))],
    (item) => item.providerId,
  );
  if (first.length >= THIN) return listed(first);

  // Still thin. The narrow moods stack their filters, and a runtime ceiling on
  // top of an origin and a vote floor leaves a shelf of one card. The vote
  // count is the filter to give up first: it is there to keep the noise out,
  // not to decide what counts as good, and the answers the member gave are not.
  // What is given up is how widely a title was seen, never how well it was
  // received: the provider holds a score floor under every listing, and a
  // shelf that came back thin is exactly where a suggestion must not slip.
  return listed(
    unseen(
      await quietly(() =>
        tmdbProvider.discoverBy({
          ...query,
          language,
          page: 1,
          voteCountGte: RELAXED_VOTES,
        }),
      ),
    ),
  );
}

/** Alternates two lists so a mixed shelf does not read as two blocks. */
function interleave<T>(left: T[], right: T[]): T[] {
  const out: T[] = [];
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    if (left[index]) out.push(left[index]);
    if (right[index]) out.push(right[index]);
  }
  return out;
}

/**
 * One list out of several, a title from each in turn so every answer given
 * shows, the strongest list first: what leads is what fits best, not whichever
 * kind happens to be asked about first.
 */
function mix<T>(lists: { item: T; score: number }[][]): T[] {
  const ordered = [...lists].sort(
    (a, b) => (b[0]?.score ?? 0) - (a[0]?.score ?? 0),
  );
  const out: T[] = [];
  const longest = Math.max(0, ...ordered.map((list) => list.length));
  for (let index = 0; index < longest; index += 1)
    for (const list of ordered) if (list[index]) out.push(list[index].item);
  return out;
}

export type { Mood, MediaType };
