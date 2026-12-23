import { describe, expect, it } from "vitest";

import { trailerFrom } from "@/lib/providers/tmdb";
import {
  choicesOf,
  countViewers,
  coverOf,
  highlightsOf,
  isForEveryone,
  questionOf,
  stagingOf,
  type Arrival,
  isMonthKey,
  recapDue,
  type RecapTitle,
} from "@/lib/recap";

const title = (
  providerId: string,
  name = `Film ${providerId}`,
): RecapTitle => ({
  kind: "movie",
  providerId,
  title: name,
  posterUrl: "https://image.tmdb.org/t/p/w342/a.jpg",
});

describe("when a month is looked back at", () => {
  it("waits for the morning of the first", () => {
    expect(recapDue(new Date(2027, 0, 1, 9, 59))).toBeNull();
    expect(recapDue(new Date(2027, 0, 1, 10, 0))).toBe("2026-12");
  });

  it("catches up on downtime, then lets it go", () => {
    expect(recapDue(new Date(2027, 0, 10, 23, 0))).toBe("2026-12");
    expect(recapDue(new Date(2027, 0, 11, 0, 0))).toBeNull();
    expect(recapDue(new Date(2026, 11, 23, 12, 0))).toBeNull();
  });
});

describe("month keys", () => {
  it("takes a month and nothing that looks like one", () => {
    expect(isMonthKey("2026-12")).toBe(true);
    for (const raw of ["2026-13", "2026-00", "2026-1", "2026-12-01", "x"])
      expect(isMonthKey(raw)).toBe(false);
  });
});

describe("the question", () => {
  it("counts people, not plays", () => {
    const viewers = countViewers([
      new Set(["movie:1", "movie:2"]),
      new Set(["movie:1"]),
    ]);
    expect([...viewers]).toEqual([
      ["movie:1", 2],
      ["movie:2", 1],
    ]);
  });

  it("puts the most watched first and offers four at most", () => {
    const titles = ["1", "2", "3", "4", "5"].map((id) => title(id));
    expect(choicesOf(titles, new Map([["movie:5", 3]]))).toEqual([
      "Film 5",
      "Film 1",
      "Film 2",
      "Film 3",
    ]);
  });

  it("is not asked when there is too little to choose from", () => {
    const twice = [title("1", "Dune"), title("2", "Dune"), title("3")];
    expect(choicesOf(twice, new Map())).toEqual([]);
  });
});

describe("horror", () => {
  const film = (voteAverage: number | null, voteCount: number | null) => ({
    kind: "movie",
    genreIds: [27, 53],
    voteAverage,
    voteCount,
  });

  it("is left out unless everybody knows it", () => {
    expect(isForEveryone(film(8.2, 18000))).toBe(true);
    expect(isForEveryone(film(4.1, 300))).toBe(false);
    // Loved by a few, or seen by everyone and not liked, is not a great one.
    expect(isForEveryone(film(7.8, 900))).toBe(false);
    expect(isForEveryone(film(5.9, 9000))).toBe(false);
    expect(isForEveryone(film(null, null))).toBe(false);
  });

  it("is the only genre held to that", () => {
    expect(isForEveryone({ ...film(4, 10), genreIds: [18] })).toBe(true);
    expect(isForEveryone({ ...film(4, 10), genreIds: null })).toBe(true);
  });
});

describe("the trailer", () => {
  const row = (values: object) => ({
    site: "YouTube",
    type: "Trailer",
    key: "abcdefghijk",
    ...values,
  });

  it("prefers the official one", () => {
    expect(
      trailerFrom({
        results: [row({}), row({ key: "ABCDEFGHIJK", official: true })],
      }),
    ).toBe("ABCDEFGHIJK");
  });

  it("takes neither a teaser, another host, nor a key that is not one", () => {
    expect(
      trailerFrom({
        results: [
          row({ type: "Teaser" }),
          row({ site: "Vimeo" }),
          row({ key: "../evil?x=1" }),
        ],
      }),
    ).toBeNull();
    expect(trailerFrom(null)).toBeNull();
  });
});

describe("what changes from one month to the next", () => {
  const arrival = (id: string, known: Partial<Arrival> = {}): Arrival => ({
    ...title(id),
    year: 2024,
    runtime: 100,
    language: "en",
    voteAverage: 6,
    voteCount: 5000,
    genreIds: [18],
    ...known,
  });
  const month = [
    arrival("old", { year: 1954, runtime: 207, language: "ja" }),
    arrival("long", { runtime: 200, language: "fr" }),
    arrival("gem", { voteAverage: 8, voteCount: 300, language: "ko" }),
    arrival("other"),
    arrival("more"),
    arrival("last"),
  ];

  it("never asks the same question two months running", () => {
    const keys = ["2026-11", "2026-12", "2027-01", "2027-02"];
    expect(new Set(keys.map(questionOf)).size).toBe(4);
  });

  it("puts the title most people know in front", () => {
    const known = arrival("known", { voteCount: 30000 });
    const cover = coverOf([...month, known]);
    expect(cover).toHaveLength(4);
    expect(cover[0].providerId).toBe("known");
  });

  it("does not show the title of the next scene twice", () => {
    const ids = (cover: Arrival[]) => cover.map(({ providerId }) => providerId);
    expect(ids(coverOf(month, "movie:old"))).not.toContain("old");
    expect(ids(coverOf(month.slice(0, 3), "movie:old"))).toContain("old");
  });

  it("tells two scenes, and others than the month before", () => {
    const first = highlightsOf("2026-12", month).map(({ kind }) => kind);
    const second = highlightsOf("2027-01", month, first).map(
      ({ kind }) => kind,
    );
    expect(first).toHaveLength(2);
    expect(second).toHaveLength(2);
    expect(second.filter((kind) => first.includes(kind))).toEqual([]);
  });

  it("does not give one title two scenes", () => {
    const alone = [arrival("old", { year: 1954, runtime: 207 })];
    expect(highlightsOf("2026-12", alone)).toHaveLength(1);
    expect(highlightsOf("2026-12", alone, [], ["movie:old"])).toEqual([]);
  });

  it("gives the black to a scene with a picture, and to one at most", () => {
    const [a, b] = highlightsOf("2026-12", month);
    const withPicture = { ...a, backdropPath: "/a.jpg" };
    expect(stagingOf([withPicture, b])).toEqual({
      loud: withPicture,
      quiet: b,
    });
    expect(stagingOf([a])).toEqual({ loud: a, quiet: null });
    expect(stagingOf([])).toEqual({ loud: null, quiet: null });
  });

  it("makes nothing up when the index does not know yet", () => {
    const unknown = Array.from({ length: 6 }, (_, index) =>
      arrival(String(index), {
        year: null,
        runtime: null,
        language: null,
        voteAverage: null,
        voteCount: null,
      }),
    );
    expect(highlightsOf("2026-12", unknown)).toEqual([]);
  });
});
