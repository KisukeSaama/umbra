import { describe, expect, it } from "vitest";

import type { StorageNode } from "@/lib/db/schema";
import { paceOf } from "@/lib/domain/storage-room";
import {
  indexTitles,
  matchFolder,
  parseFolderName,
  rankTitles,
  shortName,
  titleFolders,
  withoutEntries,
} from "@/lib/domain/storage-titles";

const dir = (
  name: string,
  bytes: number,
  children: StorageNode[] = [],
): StorageNode => ({ name, bytes, kind: "directory", children });

const tree = [
  dir("Media", 1000, [
    dir("Films", 400, [
      dir("Dune (2021) [2160p]", 100),
      dir("4K", 300, [dir("Heat (1995)", 200), dir("Alien (1979)", 100)]),
      dir("Vide (2020)", 0),
    ]),
    dir("Series", 600, [
      dir("Silo", 500, [dir("Season 01", 300), dir("Season 02", 200)]),
      dir("Mini (2022)", 100),
    ]),
  ]),
];

describe("titleFolders", () => {
  const found = titleFolders(tree);

  it("lists the titles, opening the shelves between them and a library", () => {
    expect(found.map(({ path, name }) => [...path, name].join("/"))).toEqual([
      "Films/Dune (2021) [2160p]",
      "Films/4K/Heat (1995)",
      "Films/4K/Alien (1979)",
      "Series/Silo",
      "Series/Mini (2022)",
    ]);
  });

  it("never offers a library, which nobody may delete", () => {
    expect(found.every(({ path }) => path.length >= 1)).toBe(true);
  });

  it("tells series from films, by their seasons or by their library", () => {
    expect(found.map(({ kind }) => kind)).toEqual([
      "movie",
      "movie",
      "movie",
      "tv",
      "tv",
    ]);
    expect(found[3].seasons).toBe(2);
  });

  it("reads the definition only where a name gives it", () => {
    expect(found.map(({ quality }) => quality)).toEqual([
      "4K",
      null,
      null,
      null,
      null,
    ]);
  });

  it("stays quick on thousands of folders", () => {
    const many = [
      dir("Media", 1, [
        dir(
          "Films",
          1,
          Array.from({ length: 8000 }, (_, at) => dir(`Film ${at} (2001)`, at)),
        ),
      ]),
    ];
    const known = Array.from({ length: 8000 }, (_, at) => ({
      kind: "movie" as const,
      title: `Film ${at}`,
      year: 2001,
    }));
    const started = performance.now();
    const index = indexTitles(known);
    const matched = titleFolders(many).filter((one) => matchFolder(one, index));
    expect(matched).toHaveLength(7999);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe("parseFolderName", () => {
  it.each([
    ["Dune (2021) [1080p]", "Dune", 2021],
    ["Blade Runner 2049 (2017)", "Blade Runner 2049", 2017],
    ["Matrix.1999.MULTi.1080p.x265", "Matrix", 1999],
    ["1917", "1917", null],
    ["One Piece", "One Piece", null],
  ])("reads %s", (name, title, year) => {
    expect(parseFolderName(name)).toEqual({ title, year });
  });
});

describe("shortName", () => {
  it.each([
    ["Matrix (1999)", "Matrix"],
    ["Grey's Anatomy (2005) [1080p]", "Grey's Anatomy"],
    ["(500) jours ensemble", "(500) jours ensemble"],
    ["[Coffret]", "[Coffret]"],
  ])("shortens %s", (name, short) => {
    expect(shortName(name)).toBe(short);
  });
});

describe("matchFolder", () => {
  const known = [
    { kind: "movie" as const, title: "Dune", year: 1984 },
    { kind: "movie" as const, title: "Dune : Deuxième partie", year: 2024 },
    { kind: "movie" as const, title: "Dune", year: 2021 },
    { kind: "tv" as const, title: "Shōgun", year: 2024 },
    { kind: "movie" as const, title: "Fargo", year: 1996 },
    { kind: "tv" as const, title: "Fargo", year: 2014 },
    { kind: "movie" as const, title: "Blade Runner 2049", year: 2017 },
    { kind: "movie" as const, title: "Heat", year: 1995 },
  ];
  const index = indexTitles(known);
  const match = (name: string, kind: "movie" | "tv" = "movie", seasons = 0) =>
    matchFolder({ name, kind, seasons }, index);

  it("folds accents, case and punctuation", () => {
    expect(match("Dune  Deuxieme partie (2024)")?.title).toBe(
      "Dune : Deuxième partie",
    );
    expect(match("Shogun (2024)", "tv", 1)?.title).toBe("Shōgun");
  });

  it("tells a remake by its year, a year off being the same film", () => {
    expect(match("Dune (2021)")?.year).toBe(2021);
    expect(match("Dune (1985)")?.year).toBe(1984);
    expect(match("Heat (2009)")).toBeNull();
  });

  it("refuses to choose between two titles of one name", () => {
    expect(match("Dune")).toBeNull();
  });

  it("settles a shared name by what the folder holds", () => {
    expect(match("Fargo", "tv", 3)?.kind).toBe("tv");
    expect(match("Fargo")?.kind).toBe("movie");
    expect(match("Heat", "tv", 2)).toBeNull();
  });

  it("reads a title that ends like a year", () => {
    expect(match("Blade Runner 2049")?.year).toBe(2017);
    expect(match("Blade Runner 2049 (2017)")?.year).toBe(2017);
  });
});

describe("rankTitles", () => {
  const title = (
    name: string,
    bytes: number,
    addedAt: string | null,
    requested = false,
    kind: "movie" | "tv" = "movie",
  ) => ({
    name,
    bytes,
    kind,
    requested,
    addedAt: addedAt ? new Date(addedAt) : null,
  });
  const titles = [
    title("a", 1, "2025-01-01"),
    title("b", 3, null),
    title("c", 2, "2024-01-01", true, "tv"),
  ];
  const names = (query: Parameters<typeof rankTitles>[1]) =>
    rankTitles(titles, query).map(({ name }) => name);

  it("puts the heaviest first", () => {
    expect(names({ order: "heaviest", kind: "all" })).toEqual(["b", "c", "a"]);
  });
  it("puts an unknown arrival last among the oldest", () => {
    expect(names({ order: "oldest", kind: "all" })).toEqual(["c", "a", "b"]);
  });
  it("leaves out what a member asked for", () => {
    expect(names({ order: "unrequested", kind: "all" })).toEqual(["b", "a"]);
  });
  it("keeps one kind", () => {
    expect(names({ order: "heaviest", kind: "tv" })).toEqual(["c"]);
  });
  it("leaves the list it was given alone", () => {
    expect(titles.map(({ name }) => name)).toEqual(["a", "b", "c"]);
  });
});

describe("withoutEntries", () => {
  it("takes the folder and its weight off every floor above it", () => {
    const after = withoutEntries(
      tree,
      "Media",
      ["Films", "4K"],
      ["Heat (1995)"],
    );
    expect(after?.[0].bytes).toBe(800);
    const films = after?.[0].children?.[0];
    expect(films?.bytes).toBe(200);
    expect(films?.children?.[1]).toMatchObject({ name: "4K", bytes: 100 });
    // The tree it was given is a snapshot, and stays one.
    expect(tree[0].bytes).toBe(1000);
  });

  it("says nothing changed when the name is not on the map", () => {
    expect(withoutEntries(tree, "Media", ["Films"], ["a.mkv"])).toBeNull();
    expect(withoutEntries(tree, "Media", ["Nope"], ["4K"])).toBeNull();
    expect(withoutEntries(tree, "Other", ["Films"], ["4K"])).toBeNull();
  });
});

describe("paceOf", () => {
  const day = (ago: number, usedBytes: number) => ({
    recordedAt: new Date(Date.UTC(2026, 11, 31) - ago * 86_400_000),
    usedBytes,
    availableBytes: 0,
  });

  it("reads the last thirty days, not the whole history", () => {
    expect(paceOf([day(60, 0), day(30, 50), day(0, 80)]).change).toEqual({
      bytes: 30,
      days: 30,
    });
  });
  it("counts room won back as negative", () => {
    expect(paceOf([day(20, 50), day(0, 40)]).change).toEqual({
      bytes: -10,
      days: 20,
    });
  });
  it("says nothing on a few days", () => {
    const nothing = { change: null, daysLeft: null };
    expect(paceOf([day(3, 50), day(0, 80)])).toEqual(nothing);
    expect(paceOf([])).toEqual(nothing);
  });
  it("counts back from the last measurement, however old it is", () => {
    const old = [day(400, 0), day(380, 20)].map((one) => ({
      ...one,
      availableBytes: 100,
    }));
    expect(paceOf(old).daysLeft).toBe(100);
  });
});
