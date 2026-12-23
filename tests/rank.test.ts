import { describe, expect, it } from "vitest";

import { draw, moodFit, scoreOf, trustedScore } from "@/lib/discovery/rank";

const context = { kind: "movie" as const, moods: ["laugh" as const] };

describe("ranking what may be suggested", () => {
  it("distrusts a high score few people gave", () => {
    expect(trustedScore(9, 20)).toBeLessThan(trustedScore(8, 5000));
    expect(trustedScore(null, 0)).toBe(6.5);
  });

  it("prefers a title that answers every mood asked for", () => {
    const moods = ["laugh" as const, "love" as const];
    expect(moodFit([35, 10749], moods, "movie")).toBeGreaterThan(
      moodFit([35], moods, "movie"),
    );
  });

  it("prefers a comedy to a drama with a joke in it", () => {
    expect(moodFit([35], ["laugh"], "movie")).toBeGreaterThan(
      moodFit([18, 10752, 35], ["laugh"], "movie"),
    );
  });

  it("puts what resembles their taste before an equal title", () => {
    const item = { genreIds: [35], voteAverage: 7.5, voteCount: 2000 };
    expect(scoreOf(item, 0, context)).toBeGreaterThan(
      scoreOf(item, 20, context),
    );
    expect(scoreOf(item, 20, context)).toBeGreaterThan(
      scoreOf(item, null, context),
    );
  });

  it("draws the better titles far more often, and not always the same", () => {
    const pool = Array.from({ length: 40 }, (_, index) => ({
      item: { id: index, year: 2000 },
      score: 3 - index * 0.06,
    }));
    const firsts = new Set<number>();
    let good = 0;
    for (let run = 0; run < 300; run += 1) {
      const picks = draw(pool, 6);
      expect(new Set(picks.map(({ item }) => item.id)).size).toBe(6);
      firsts.add(picks[0].item.id);
      good += picks.filter(({ item }) => item.id < 15).length;
    }
    expect(firsts.size).toBeGreaterThan(3);
    expect(good / (300 * 6)).toBeGreaterThan(0.75);
  });

  it("does not answer six times with the same kind of film", () => {
    const pool = [
      ...Array.from({ length: 6 }, () => ({
        item: { genreIds: [35, 18] },
        score: 2,
      })),
      { item: { genreIds: [35, 12] }, score: 1.8 },
    ];
    const [, second] = draw(pool, 2, () => 0.5);
    expect(second.item.genreIds).toEqual([35, 12]);
  });
});
