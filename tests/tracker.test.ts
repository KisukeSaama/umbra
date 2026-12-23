import { describe, expect, it } from "vitest";

import {
  broadcastDay,
  currentSeason,
  drawnSeasons,
  markOf,
  nextBroadcast,
  searchAims,
  seasonsOf,
  showState,
  stripCells,
  type EpisodeMark,
  type TrackedEpisode,
} from "@/lib/tracker";

const DAY = "2026-12-23";

/** A season written as its marks: h(ere) m(issing) a(side) c(oming). */
function season(
  number: number,
  marks: string,
  airDate: string | null | ((index: number) => string | null) = "2026-01-01",
): TrackedEpisode[] {
  const names: Record<string, EpisodeMark> = {
    h: "here",
    m: "missing",
    a: "aside",
    c: "coming",
  };
  return [...marks].map((mark, index) => ({
    season: number,
    number: index + 1,
    title: null,
    airDate: typeof airDate === "function" ? airDate(index) : airDate,
    mark: names[mark],
    taskId: mark === "m" ? `${number}-${index + 1}` : null,
  }));
}

describe("the season being followed", () => {
  it("is the one of the next broadcast, not of a later announcement", () => {
    const seasons = seasonsOf([
      ...season(3, "cc", "2027-06-01"),
      ...season(2, "hc", (index) => (index ? "2026-12-28" : "2026-12-21")),
    ]);
    expect(currentSeason(seasons, DAY)?.number).toBe(2);
    expect(nextBroadcast(seasons, DAY)).toMatchObject({ season: 2, number: 2 });
  });

  it("is the announced one once the last is over", () => {
    const seasons = seasonsOf([
      ...season(1, "hh"),
      ...season(2, "cc", "2027-06-01"),
    ]);
    expect(currentSeason(seasons, DAY)?.number).toBe(2);
  });

  it("is the last with a date when nothing is announced", () => {
    const seasons = seasonsOf([
      ...season(1, "hh"),
      ...season(2, "hh"),
      ...season(3, "cc", null),
    ]);
    expect(currentSeason(seasons, DAY)?.number).toBe(2);
  });

  it("is the last of all when nothing has a date, and none without any", () => {
    expect(currentSeason(seasonsOf(season(4, "c", null)), DAY)?.number).toBe(4);
    expect(currentSeason([], DAY)).toBeNull();
  });

  it("is drawn with the other seasons that lack something", () => {
    const seasons = seasonsOf([
      ...season(1, "hm"),
      ...season(2, "ha"),
      ...season(3, "hh"),
    ]);
    expect(drawnSeasons(seasons, DAY).map(({ number }) => number)).toEqual([
      1, 3,
    ]);
  });
});

describe("the strip", () => {
  const spans = (marks: string) =>
    stripCells(season(1, marks)).map(({ from, to }) => [from, to]);

  it("draws every episode of a season that fits", () => {
    expect(spans("h".repeat(24))).toHaveLength(24);
  });

  it("folds the runs of a long one and leaves the hole visible", () => {
    expect(spans(`${"h".repeat(38)}m${"h".repeat(21)}`)).toEqual([
      [1, 38],
      [39, 39],
      [40, 60],
    ]);
  });

  it("does not fold a run too short to gain anything", () => {
    expect(spans(`hh${"m".repeat(30)}`)).toEqual([
      [1, 1],
      [2, 2],
      [3, 32],
    ]);
  });

  it("does not fold across a number that is not listed", () => {
    const gap = season(1, "h".repeat(40)).filter(({ number }) => number !== 20);
    expect(stripCells(gap).map(({ from, to }) => [from, to])).toEqual([
      [1, 19],
      [21, 40],
    ]);
  });
});

describe("what is searched for", () => {
  it("is the season when all of it is missing, and episodes otherwise", () => {
    const seasons = seasonsOf([
      ...season(1, "mmm"),
      ...season(2, "hmhm"),
      // Still on the air: there is no pack to find yet.
      ...season(3, "mmc"),
    ]);
    expect(searchAims(seasons)).toEqual([
      { season: 1, episode: null },
      { season: 2, episode: 2 },
      { season: 2, episode: 4 },
      { season: 3, episode: 1 },
      { season: 3, episode: 2 },
    ]);
  });
});

describe("words", () => {
  it("marks an episode by its status and its task", () => {
    expect(markOf("available", "done", true)).toBe("here");
    expect(markOf("aired_missing", "open", true)).toBe("missing");
    expect(markOf("aired_missing", "dismissed", true)).toBe("aside");
    expect(markOf("aired_missing", null, true)).toBe("aside");
    expect(markOf("scheduled", null, false)).toBe("coming");
    expect(markOf("scheduled", null, true)).toBe("unread");
  });

  it("says over before paused, since the sync pauses what is over", () => {
    expect(showState("Ended", false)).toBe("ended");
    expect(showState("Canceled", true)).toBe("canceled");
    expect(showState("Returning Series", false)).toBe("paused");
    expect(showState("Returning Series", true)).toBe("airing");
    expect(showState(null, true)).toBe("airing");
  });

  it("names a broadcast day the way it is said", () => {
    expect(broadcastDay("2026-12-23", DAY, "fr")).toBe("Aujourd\u2019hui");
    expect(broadcastDay("2026-12-24", DAY, "fr")).toBe("Demain");
    expect(broadcastDay("2026-12-28", DAY, "fr")).toBe("Lundi");
    expect(broadcastDay("2026-12-30", DAY, "fr")).toBe("30 déc.");
    expect(broadcastDay("2027-12-01", DAY, "fr")).toBe("1 déc. 2027");
  });
});
