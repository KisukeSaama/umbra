import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  details: vi.fn(),
  tmdbSearch: vi.fn(),
  tmdbRecommendations: vi.fn(),
  malSearch: vi.fn(),
  malRecommendations: vi.fn(),
}));
vi.mock("@/lib/providers/tmdb", () => ({
  tmdbProvider: {
    details: mocks.details,
    search: mocks.tmdbSearch,
    recommendations: mocks.tmdbRecommendations,
  },
}));
vi.mock("@/lib/providers/myanimelist", () => ({
  myAnimeList: {
    search: mocks.malSearch,
    recommendations: mocks.malRecommendations,
  },
}));

import { similarTitles } from "@/lib/domain/similar";

function anime(providerId: string, title: string, releaseDate: string) {
  return {
    provider: "tmdb",
    providerId,
    kind: "tv",
    title,
    originalTitle: null,
    releaseDate,
    genreIds: [16],
    originalLanguage: "ja",
    voteAverage: 7,
    voteCount: 500,
  };
}

function entry(malId: number, title: string, startDate: string, score: number) {
  return {
    malId,
    title,
    mediaType: "tv",
    startDate,
    genres: [],
    score,
    scoringUsers: 1000,
  };
}

/** MAL is rationed, so what a shelf of anime may cost it is pinned here. */
describe("similar anime", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.details.mockResolvedValue(anime("1", "Seed", "2009-04-05"));
    mocks.tmdbRecommendations.mockResolvedValue([]);
    mocks.malSearch.mockResolvedValue([entry(10, "Seed", "2009-04-05", 9)]);
    mocks.malRecommendations.mockResolvedValue([
      { ...entry(20, "Exact", "2011-10-02", 9.03), votes: 9 },
      { ...entry(30, "Show Season 2", "2017-01-01", 8.5), votes: 5 },
    ]);
    mocks.tmdbSearch.mockImplementation(async (query: string) =>
      query === "Exact"
        ? [anime("2", "Exact", "2011-10-02")]
        : [anime("3", "Show", "2013-04-07")],
    );
  });

  it("scores the shelf without asking MAL about each title", async () => {
    const shelf = await similarTitles("tv", "1", "en");

    expect(
      shelf.map((row) => [row.providerId, row.voteAverage, row.scoreSource]),
    ).toEqual([
      ["2", 9.03, "myanimelist"],
      // Reached through its sequel, whose score is not the show's.
      ["3", 7, undefined],
    ]);
    // The one search is for the seed itself.
    expect(mocks.malSearch).toHaveBeenCalledTimes(1);
    expect(mocks.malRecommendations).toHaveBeenCalledTimes(1);
  });
});
