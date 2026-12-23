import { describe, expect, it } from "vitest";

import {
  ANIMATION_GENRE_ID,
  discoverQueriesFor,
  matchesQuery,
} from "@/lib/discovery/moods";

/**
 * The picker now filters a ranking it already holds, so the filter has to read
 * a row exactly the way the provider reads the same query. A drift between the
 * two would put a horror film under "make me laugh" on one half only.
 */

const [laughFilm] = discoverQueriesFor({
  moods: ["laugh"],
  visualStyles: ["anime", "cartoon", "live"],
  format: "movie",
  duration: "any",
});

describe("reading a row against a query", () => {
  it("accepts a row carrying one included genre and none excluded", () => {
    expect(matchesQuery({ kind: "movie", genreIds: [35, 18] }, laughFilm)).toBe(
      true,
    );
  });

  it("refuses an excluded genre whatever else the row carries", () => {
    expect(matchesQuery({ kind: "movie", genreIds: [35, 27] }, laughFilm)).toBe(
      false,
    );
  });

  it("refuses a row with no included genre, and the other kind", () => {
    expect(matchesQuery({ kind: "movie", genreIds: [18] }, laughFilm)).toBe(
      false,
    );
    expect(matchesQuery({ kind: "tv", genreIds: [35] }, laughFilm)).toBe(false);
  });

  it("keeps anime to Japanese animation", () => {
    const [onlyAnime] = discoverQueriesFor({
      moods: ["adventure"],
      visualStyles: ["anime"],
      format: "movie",
      duration: "any",
    });
    const drawn = [12, ANIMATION_GENRE_ID];
    expect(
      matchesQuery(
        { kind: "movie", genreIds: drawn, originalLanguage: "ja" },
        onlyAnime,
      ),
    ).toBe(true);
    expect(
      matchesQuery(
        { kind: "movie", genreIds: drawn, originalLanguage: "en" },
        onlyAnime,
      ),
    ).toBe(false);
    expect(
      matchesQuery(
        { kind: "movie", genreIds: [12], originalLanguage: "ja" },
        onlyAnime,
      ),
    ).toBe(false);
  });

  it("leaves a length question to the provider, since a row has no runtime", () => {
    const [short] = discoverQueriesFor({
      moods: ["laugh"],
      visualStyles: ["anime", "cartoon", "live"],
      format: "movie",
      duration: "short",
    });
    expect(matchesQuery({ kind: "movie", genreIds: [35] }, short)).toBe(false);
  });
});
