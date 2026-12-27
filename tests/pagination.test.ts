import { describe, expect, it } from "vitest";

import {
  mergePage,
  mergePageBy,
  mergeWindow,
  pageHref,
  paginate,
  parsePage,
  toSearchParams,
} from "@/lib/pagination";
import {
  compareQueueRows,
  parseQueueOrder,
  parseQueueStage,
  parseQueueKind,
  queueHref,
} from "@/lib/queue";
import {
  DEFAULT_DIRECTORY_SORT,
  nextDirectorySort,
  parseDirectorySort,
} from "@/lib/directory-sort";

describe("ordering an administration queue", () => {
  it("opens on what waits for a decision", () => {
    expect(parseQueueStage(undefined)).toBe("todo");
    expect(parseQueueStage("nonsense")).toBe("todo");
    expect(parseQueueStage("done")).toBe("done");
    expect(parseQueueStage(["all", "todo"])).toBe("all");
  });

  it("reads work in progress oldest first unless asked otherwise", () => {
    expect(parseQueueOrder(undefined, "todo")).toBe("oldest");
    expect(parseQueueOrder("anything", "doing")).toBe("oldest");
    expect(parseQueueOrder("recent", "todo")).toBe("recent");
    expect(parseQueueOrder("wanted", "todo")).toBe("wanted");
    expect(parseQueueOrder(["wanted", "recent"], "todo")).toBe("wanted");
  });

  it("reads what is settled, and everything, newest first by default", () => {
    expect(parseQueueOrder(undefined, "done")).toBe("recent");
    expect(parseQueueOrder("anything", "all")).toBe("recent");
    expect(parseQueueOrder("oldest", "done")).toBe("oldest");
  });

  const row = (id: string, waiting: number, day: number, title = "") => ({
    id,
    media: { title },
    waiting,
    createdAt: new Date(Date.UTC(2026, 0, day)),
  });
  const requests = [row("r1", 1, 5), row("r2", 4, 2)];
  const asks = [row("a1", 4, 3), row("a2", 2, 1)];

  it("merges two tables newest first", () => {
    const page = paginate(4, 1, 10);
    const ids = mergePageBy(
      page,
      [requests, asks],
      compareQueueRows("recent"),
    ).map(({ id }) => id);
    expect(ids).toEqual(["r1", "a1", "r2", "a2"]);
  });

  it("merges two tables oldest first", () => {
    const page = paginate(4, 1, 10);
    const ids = mergePageBy(
      page,
      [[...requests].reverse(), [...asks].reverse()],
      compareQueueRows("oldest"),
    ).map(({ id }) => id);
    expect(ids).toEqual(["a2", "r2", "a1", "r1"]);
  });

  it("merges two tables by who waits most, oldest first among equals", () => {
    const page = paginate(4, 1, 10);
    const ids = mergePageBy(
      page,
      [[...requests].reverse(), asks],
      compareQueueRows("wanted"),
    ).map(({ id }) => id);
    expect(ids).toEqual(["r2", "a1", "a2", "r1"]);
  });

  it("merges two tables by title, accents and case aside", () => {
    const requests = [row("r1", 1, 5, "Élite"), row("r2", 1, 2, "zorro")];
    const asks = [row("a1", 1, 3, "Dune"), row("a2", 1, 1, "Fargo")];
    const ids = (order: "title" | "title-desc") =>
      mergePageBy(
        paginate(4, 1, 10),
        [requests, asks],
        compareQueueRows(order),
      ).map(({ id }) => id);
    expect(ids("title")).toEqual(["a1", "r1", "a2", "r2"]);
    expect(ids("title-desc")).toEqual(["r2", "a2", "r1", "a1"]);
  });

  it("writes an address that carries only what is not the default", () => {
    const from = { stage: "doing", order: "recent" } as const;
    const params = new URLSearchParams("stage=doing&order=recent&page=3&q=du");
    const href = (change: Parameters<typeof queueHref>[3], current = from) =>
      queueHref("/q", params, current, change);
    expect(href({ stage: "todo" })).toBe("/q?q=du");
    expect(href({ order: "oldest" })).toBe("/q?stage=doing&q=du");
    expect(href({ order: "title" })).toBe("/q?stage=doing&order=title&q=du");
    expect(href({ kind: "tv", order: "oldest" })).toBe(
      "/q?stage=doing&q=du&kind=tv",
    );
    expect(
      queueHref(
        "/q",
        params,
        { stage: "doing", order: "title" },
        { stage: "all" },
      ),
    ).toBe("/q?stage=all&order=title&q=du");
  });
});

describe("cutting a queue to films or series", () => {
  it("reads anything unknown as both", () => {
    expect(parseQueueKind("movie")).toBe("movie");
    expect(parseQueueKind("tv")).toBe("tv");
    expect(parseQueueKind(null)).toBe("all");
    expect(parseQueueKind("anime")).toBe("all");
  });

  it("is kept by a change of stage and dropped for both", () => {
    const params = new URLSearchParams("kind=movie&page=2");
    const from = { stage: "todo", order: "oldest" } as const;
    expect(queueHref("/q", params, from, { stage: "doing" })).toBe(
      "/q?kind=movie&stage=doing",
    );
    expect(queueHref("/q", params, from, { kind: "all" })).toBe("/q");
  });
});

describe("sorting the directory by a column", () => {
  it("opens on the last sign-in, whatever is typed in the address", () => {
    expect(parseDirectorySort(null)).toEqual(DEFAULT_DIRECTORY_SORT);
    expect(parseDirectorySort("-nonsense")).toEqual(DEFAULT_DIRECTORY_SORT);
    expect(parseDirectorySort("-name")).toEqual({
      column: "name",
      descending: true,
    });
  });

  it("goes one way, then the other, then back to how it opens", () => {
    const walk = (column: "name" | "requests" | "seen") => {
      const steps: (string | null)[] = [];
      let at: string | null = null;
      for (let press = 0; press < 3; press++) {
        at = nextDirectorySort(parseDirectorySort(at), column);
        steps.push(at);
      }
      return steps;
    };
    expect(walk("name")).toEqual(["name", "-name", null]);
    expect(walk("requests")).toEqual(["-requests", "requests", null]);
    expect(walk("seen")).toEqual(["seen", null, "seen"]);
  });
});

describe("reading a page number", () => {
  it("takes a whole number above zero", () => {
    expect(parsePage("3")).toBe(3);
    expect(parsePage(["2", "5"])).toBe(2);
  });

  it("falls back to the first page on anything else", () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage(null)).toBe(1);
    expect(parsePage("")).toBe(1);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("-4")).toBe(1);
    expect(parsePage("1.5")).toBe(1);
    expect(parsePage("last")).toBe(1);
  });
});

describe("slicing a list", () => {
  it("counts the pages and where each one starts", () => {
    expect(paginate(25, 1, 10)).toMatchObject({ pageCount: 3, offset: 0 });
    expect(paginate(25, 2, 10)).toMatchObject({ pageCount: 3, offset: 10 });
    expect(paginate(30, 3, 10)).toMatchObject({ pageCount: 3, offset: 20 });
  });

  it("keeps an empty list on a single page", () => {
    expect(paginate(0, 1, 10)).toMatchObject({
      page: 1,
      pageCount: 1,
      offset: 0,
    });
  });

  it("clamps a page number past the end back into the list", () => {
    expect(paginate(25, 9, 10)).toMatchObject({ page: 3, offset: 20 });
    expect(paginate(25, 0, 10)).toMatchObject({ page: 1, offset: 0 });
  });
});

describe("the address of another page", () => {
  it("keeps every other parameter", () => {
    const params = toSearchParams({ q: "dune", page: "2" });
    expect(pageHref("/news", params, "page", 3)).toBe("/news?q=dune&page=3");
  });

  it("drops the parameter on the first page", () => {
    const params = toSearchParams({ page: "4" });
    expect(pageHref("/news", params, "page", 1)).toBe("/news");
  });

  it("pages one list without touching the other", () => {
    const params = toSearchParams({ requests: "2", reports: "3" });
    expect(pageHref("/activity", params, "reports", 4, "reports")).toBe(
      "/activity?requests=2&reports=4#reports",
    );
  });

  it("carries a repeated parameter through", () => {
    const params = toSearchParams({ tag: ["a", "b"] });
    expect(pageHref("/news", params, "page", 2)).toBe(
      "/news?tag=a&tag=b&page=2",
    );
  });
});

describe("a page of two lists", () => {
  const at = (row: { at: string }) => new Date(row.at);
  const a1 = { id: "a1", at: "2026-09-01T10:00:00Z" };
  const a2 = { id: "a2", at: "2026-09-03T10:00:00Z" };
  const b1 = { id: "b1", at: "2026-09-02T10:00:00Z" };
  const b2 = { id: "b2", at: "2026-09-04T10:00:00Z" };

  it("reads each side up to the end of the wanted page", () => {
    // Neither table can be offset on its own: the tenth line of the merged
    // list may be the tenth of one side or the first of the other.
    expect(mergeWindow(paginate(40, 1, 10))).toEqual({ limit: 10, offset: 0 });
    expect(mergeWindow(paginate(40, 3, 10))).toEqual({ limit: 30, offset: 0 });
  });

  it("interleaves by date, newest first", () => {
    expect(
      mergePage(
        paginate(4, 1, 10),
        [
          [a2, a1],
          [b2, b1],
        ],
        at,
      ).map((r) => r.id),
    ).toEqual(["b2", "a2", "b1", "a1"]);
  });

  it("cuts the asked page out of the merged list", () => {
    const page = paginate(4, 2, 2);
    expect(
      mergePage(
        page,
        [
          [a2, a1],
          [b2, b1],
        ],
        at,
      ).map((r) => r.id),
    ).toEqual(["b1", "a1"]);
  });

  it("keeps the order the lists were given in on a tie", () => {
    const first = { id: "first", at: "2026-09-01T10:00:00Z" };
    const second = { id: "second", at: "2026-09-01T10:00:00Z" };
    expect(
      mergePage(paginate(2, 1, 10), [[first], [second]], at).map((r) => r.id),
    ).toEqual(["first", "second"]);
  });

  it("hands back nothing rather than throwing past the end", () => {
    expect(mergePage(paginate(0, 1, 10), [[], []], at)).toEqual([]);
  });
});
