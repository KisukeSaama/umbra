import { describe, expect, it } from "vitest";

import { ago, since } from "@/components/admin/since";
import {
  askedEpisodes,
  estimate,
  fillsOn,
  foldSeasons,
  missingEpisodes,
  runsOf,
  weighs,
} from "@/lib/desk";

const season = (providerId: string, seasonNumber: number) => ({
  providerId,
  seasonNumber,
  episodes: [{ number: 1 }],
});

describe("the episodes on the desk", () => {
  it("puts an accepted series' seasons on its own row", () => {
    const { byRequest, rest } = foldSeasons(
      [season("1", 1), season("1", 2), season("2", 1)],
      new Set(["1"]),
      [],
    );
    expect(byRequest.get("1")).toHaveLength(2);
    expect(rest.map(({ providerId }) => providerId)).toEqual(["2"]);
  });

  it("leaves out a season somebody asked for, and only that one", () => {
    const { rest } = foldSeasons([season("1", 1), season("1", 2)], new Set(), [
      { providerId: "1", seasonNumber: 2 },
    ]);
    expect(rest.map(({ seasonNumber }) => seasonNumber)).toEqual([1]);
  });

  it("leaves out the whole series when the ask names no season", () => {
    const { rest } = foldSeasons([season("1", 1), season("1", 2)], new Set(), [
      { providerId: "1", seasonNumber: null },
    ]);
    expect(rest).toEqual([]);
  });

  it("folds numbers into runs", () => {
    expect(runsOf([1, 2, 3, 7, 9, 10])).toEqual([
      [1, 3],
      [7, 7],
      [9, 10],
    ]);
    expect(runsOf([])).toEqual([]);
  });
});

describe("how long something has waited", () => {
  const now = new Date(2026, 11, 23, 8, 0);

  it("counts calendar days, not periods of twenty-four hours", () => {
    expect(since(new Date(2026, 11, 22, 23, 50), "en", now)).toBe("yesterday");
    expect(since(new Date(2026, 11, 23, 0, 5), "fr", now)).toBe(
      "aujourd\u2019hui",
    );
    expect(since(new Date(2026, 11, 18, 12, 0), "fr", now)).toBe(
      "il y a 5 jours",
    );
  });

  it("gives the date once a month has gone by", () => {
    expect(since(new Date(2026, 9, 2), "en", now)).toBe("Oct 2, 2026");
  });

  it("never speaks of the future", () => {
    expect(since(new Date(2026, 11, 24), "en", now)).toBe("today");
  });
});

describe("what an answer would take", () => {
  const seasons = [
    { seasonNumber: 1, listed: 8, missing: 0 },
    { seasonNumber: 2, listed: 8, missing: 5 },
    { seasonNumber: 3, listed: 6, missing: 6 },
  ];

  it("counts one file for one episode, whatever the calendar says", () => {
    expect(
      askedEpisodes({ seasonNumber: 2, episodeNumber: 4 }, 5, seasons),
    ).toBe(1);
  });

  it("believes the files over the calendar", () => {
    const ask = { seasonNumber: 2, episodeNumber: null };
    expect(askedEpisodes(ask, 3, seasons)).toBe(3);
    expect(askedEpisodes(ask, undefined, seasons)).toBe(5);
    expect(askedEpisodes(ask, 0, seasons)).toBe(5);
  });

  it("reads the whole series when no season is named", () => {
    expect(
      askedEpisodes(
        { seasonNumber: null, episodeNumber: null },
        undefined,
        seasons,
      ),
    ).toBe(11);
  });

  it("says nothing rather than zero when nothing is known", () => {
    expect(missingEpisodes(undefined)).toBeNull();
    expect(missingEpisodes([seasons[0]])).toBeNull();
    expect(weighs(null, 8)).toBeNull();
    expect(weighs(4e9, null)).toBeNull();
    expect(weighs(4e9, 8)).toBe(32e9);
  });

  it("keeps two figures of an estimate", () => {
    expect(estimate(25_939_041_570)).toBe(26e9);
    expect(estimate(487_010_656_288)).toBe(490e9);
    expect(estimate(7)).toBe(7);
    expect(estimate(0)).toBe(0);
  });

  it("dates the day the disk is full only while it is in sight", () => {
    const now = new Date(2026, 11, 23);
    expect(fillsOn(null, now)).toBeNull();
    expect(fillsOn(5000, now)).toBeNull();
    expect(fillsOn(90, now)).toEqual(new Date(2027, 2, 23));
  });
});

describe("how long ago something ran", () => {
  const now = new Date(2026, 11, 23, 12, 0);
  const before = (minutes: number) =>
    new Date(now.getTime() - minutes * 60_000);

  it("counts minutes, then hours, then days", () => {
    expect(ago(before(18), "en", now)).toBe("18 min. ago");
    expect(ago(before(170), "en", now)).toBe("2 hr. ago");
    expect(ago(before(26 * 60), "en", now)).toBe("yesterday");
  });
});
