import "server-only";

import { monthlyStats } from "@/lib/domain/analytics";
import {
  featuredAnnouncement,
  latestAnnouncement,
} from "@/lib/domain/announcements";
import { isOnServer } from "@/lib/domain/availability";
import {
  decorate,
  titleDetail,
  titlePlexLinks,
  titleScore,
  titleTrailer,
  type CatalogResult,
} from "@/lib/domain/catalog";
import { sagaShelf } from "@/lib/domain/collections";
import {
  airingShelf,
  becauseYouAsked,
  forYouShelf,
  trendingShelf,
  upcomingShelf,
} from "@/lib/domain/discovery";
import { followUpGlance } from "@/lib/domain/follow-up";
import { currentFundraiser, journal, memberShare } from "@/lib/domain/journal";
import { recentlyAdded } from "@/lib/domain/library";
import { moreFrom, personPage, titleCrew } from "@/lib/domain/people";
import { activePoll } from "@/lib/domain/polls";
import { recapOf } from "@/lib/domain/recap";
import { openAsksFor } from "@/lib/domain/reports";
import {
  followedRequestFor,
  inProgressRequests,
  lastRemovedAt,
  liveRequestFor,
} from "@/lib/domain/requests";
import { upcomingEpisodes, watchingThisWeek } from "@/lib/domain/series";
import { settledAsksFor } from "@/lib/domain/settled";
import { similarTitles } from "@/lib/domain/similar";
import { storageOutlook } from "@/lib/domain/storage";
import { NotFoundError } from "@/lib/errors";
import { dayKey } from "@/lib/format";
import { parsePage } from "@/lib/pagination";
import type { MediaKind } from "@/lib/providers/metadata";
import { isMonthKey } from "@/lib/recap";
import { shared } from "@/lib/shared-read";
import { forMembers } from "@/server/pages/read";

/**
 * Two weeks of broadcasts, the one behind and the one ahead. The list is read
 * from its oldest day, so a short limit would cut the week it is there for.
 */
const WEEK_EPISODES = 40;

/** Moved by the sync and by nothing a reader does, so half a minute is new. */
const SHARED_MS = 30_000;
const roomLeft = shared(SHARED_MS, storageOutlook);
const monthInFigures = shared(SHARED_MS, monthlyStats);

export const home = forMembers(async ({ viewer }) => {
  const [recent, mine, inProgress, poll, featured, storage, stats] =
    await Promise.all([
      recentlyAdded(14),
      followUpGlance(viewer.id),
      inProgressRequests(10),
      activePoll(viewer.id),
      featuredAnnouncement(viewer.id),
      roomLeft(),
      monthInFigures(),
    ]);
  const latest = await latestAnnouncement(viewer.id, featured?.id, poll?.id);
  return { recent, mine, inProgress, poll, featured, latest, storage, stats };
});

/**
 * The week of what this member watches. It asks the provider about each show,
 * so it comes in on its own rather than holding the page. The history behind it
 * is read live and dropped with the answer, never stored.
 */
export const week = forMembers(async ({ viewer, locale }) => {
  const watching = await watchingThisWeek(viewer.id, locale, WEEK_EPISODES);
  const personal = watching.length > 0;
  return {
    episodes: personal ? watching : await upcomingEpisodes(WEEK_EPISODES),
    personal,
    // The day the calendar is judged against is the one of the server.
    today: dayKey(),
  };
});

export const trending = forMembers(({ locale }) => trendingShelf(locale));
export const airing = forMembers(({ locale }) => airingShelf(locale));
export const inCinemas = forMembers(({ locale }) => upcomingShelf(locale));
export const forYou = forMembers(({ viewer, locale }) =>
  forYouShelf(viewer.id, locale),
);

/** Fewer than this left over is a remainder, not a selection. */
const WORTH_A_SHELF = 4;

/**
 * What the last request leads to, less what the selection above has already
 * shown: both are drawn from the same tastes, and a title met twice on a page
 * reads as a page that ran out of ideas.
 */
export const fromYourRequests = forMembers(async ({ viewer, locale }) => {
  const [shelf, shown] = await Promise.all([
    becauseYouAsked(viewer.id, locale),
    forYouShelf(viewer.id, locale),
  ]);
  if (!shelf) return null;
  const items = without(shelf.items, shown);
  return items.length < WORTH_A_SHELF ? null : { seed: shelf.seed, items };
});

export const news = forMembers(async ({ viewer, search }) => {
  const [pinned, newest, poll] = await Promise.all([
    featuredAnnouncement(viewer.id),
    latestAnnouncement(viewer.id),
    activePoll(viewer.id),
  ]);
  const front = pinned ?? newest;
  const now = new Date();
  const { page, months } = await journal(
    viewer.id,
    parsePage(search.get("page")),
    front?.id,
    now,
  );
  return {
    front,
    newestAt: newest?.publishedAt ?? null,
    poll,
    now,
    page,
    months,
    alongside: page.page === 1 ? await alongside(viewer.id, front?.id) : null,
  };
});

/** What one can take part in, then what came of it and the room there is. */
async function alongside(accountId: string, frontId?: string) {
  const [fundraiser, storage, share] = await Promise.all([
    currentFundraiser(accountId, frontId),
    roomLeft(),
    memberShare(accountId),
  ]);
  return { fundraiser, storage, share };
}

export const month = forMembers(async ({ viewer, search }) => {
  const key = search.get("month") ?? "";
  const recap = isMonthKey(key) ? await recapOf(key, viewer.id) : null;
  if (!recap) throw new NotFoundError();
  return recap;
});

export const person = forMembers(({ search, locale }) =>
  personPage(numeric(search, "id"), locale),
);

/**
 * One title, with everything its buttons depend on.
 *
 * The credits are asked for alongside it, so the byline and the cast cost no
 * extra wait. The score, the saga, the other work of whoever signs it and the
 * similar titles are reads of their own, so a slow provider holds none of this
 * back.
 */
export const title = forMembers(async ({ viewer, search, locale }) => {
  const { kind, id } = subject(search);
  const [detail, crew, plex, trailer] = await Promise.all([
    titleDetail(kind, id, locale),
    titleCrew(kind, id, locale),
    titlePlexLinks(kind, id),
    titleTrailer(kind, id, locale),
  ]);
  const { availability } = detail;
  const laddered =
    detail.kind === "tv" && !detail.alternateCut && detail.seasons.length > 0;

  const [followed, live, storage, removedAt, openAsks, settled] =
    await Promise.all([
      availability === "requested"
        ? followedRequestFor(detail.kind, detail.providerId, viewer.id)
        : null,
      availability === "requested"
        ? liveRequestFor(detail.kind, detail.providerId)
        : null,
      /*
       * Two things a member about to ask should know, read only when there is
       * an ask to make: that the server is short of room, said where it changes
       * something rather than on every page, and that the title was here before.
       */
      isOnServer(availability) ? null : roomLeft(),
      availability === "absent"
        ? lastRemovedAt(detail.kind, detail.providerId)
        : null,
      /*
       * What has already been asked, so a season never offers an ask a second
       * time, and what the administration has just answered, which the index
       * will only show at the next scan. Not in `titleDetail`, because they say
       * what the buttons may do and not what the title is.
       */
      laddered ? openAsksFor(detail.kind, detail.providerId) : null,
      laddered ? settledAsksFor(detail.kind, detail.providerId) : null,
    ]);

  return {
    detail,
    crew,
    plex,
    trailer,
    followed,
    live,
    crowded: storage?.state === "full",
    removedAt,
    seasons: openAsks && settled ? { openAsks, settled } : null,
  };
});

export const score = forMembers(({ search, locale }) => {
  const { kind, id } = subject(search);
  return titleScore(kind, id, locale);
});

/**
 * The whole saga, so a missing part is seen beside the ones that are here
 * rather than found out one search at a time.
 */
export const saga = forMembers(({ search, locale }) =>
  sagaShelf(numeric(search, "collection"), locale),
);

export const similar = forMembers(async ({ search, locale }) => {
  const { kind, id } = subject(search);
  const titles = await similarTitles(kind, id, locale)
    .then(decorate)
    .catch(() => []);
  return withoutSaga(titles, search, locale);
});

/** The other work of whoever signs it. */
export const more = forMembers(async ({ search, locale }) => {
  const { kind, id } = subject(search);
  const titles = await moreFrom(
    numeric(search, "person"),
    { kind, providerId: id },
    locale,
  ).catch(() => []);
  return withoutSaga(titles, search, locale);
});

/**
 * The saga has a shelf of its own, so the shelves under it leave its parts out:
 * two rails opening on the same two sequels read as one list printed twice.
 */
async function withoutSaga(
  items: CatalogResult[],
  search: URLSearchParams,
  locale: string,
): Promise<CatalogResult[]> {
  if (!search.has("collection")) return items;
  return without(items, await sagaShelf(numeric(search, "collection"), locale));
}

function without(items: CatalogResult[], shown: CatalogResult[]) {
  const keyOf = (item: CatalogResult) => `${item.kind}:${item.providerId}`;
  const seen = new Set(shown.map(keyOf));
  return items.filter((item) => !seen.has(keyOf(item)));
}

/** An identifier of the provider. Anything else names nothing. */
function numeric(search: URLSearchParams, name: string): string {
  const value = search.get(name) ?? "";
  if (!/^\d+$/.test(value)) throw new NotFoundError();
  return value;
}

export function subject(search: URLSearchParams): {
  kind: MediaKind;
  id: string;
} {
  const kind = search.get("kind");
  if (kind !== "movie" && kind !== "tv") throw new NotFoundError();
  return { kind, id: numeric(search, "id") };
}
