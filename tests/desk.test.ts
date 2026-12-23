import { describe, expect, it } from "vitest";

import { since } from "@/components/admin/since";
import { foldSeasons, runsOf } from "@/lib/desk";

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
