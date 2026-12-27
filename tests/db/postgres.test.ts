import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { eq, sql } from "drizzle-orm";

import { HISTORY_RUNS } from "@/lib/jobs/history";

import { emptyDatabase, hasDatabase, prepareDatabase } from "./harness";

/**
 * What only a database can answer.
 *
 * The rest of the suite is pure rules, which is why it runs anywhere. The rules
 * below are written in SQL, and they are the ones that went wrong: a status that
 * could move backwards, presence that could only ever become true. They are in
 * one file on purpose, since two files would be two workers emptying the same
 * database at the same moment.
 *
 * Skipped unless `UMBRA_TEST_DATABASE_URL` points at a database they may empty.
 */

let db: typeof import("@/lib/db").db;
let schema: typeof import("@/lib/db/schema");
let requests: typeof import("@/lib/domain/requests");
let series: typeof import("@/lib/domain/series");
let session: typeof import("@/lib/auth/session");
let reportDomain: typeof import("@/lib/domain/reports");
let library: typeof import("@/lib/domain/library");
let catalog: typeof import("@/lib/domain/catalog");

beforeAll(async () => {
  if (!hasDatabase) return;
  await prepareDatabase();
  // Imported after the environment is set: the pool reads it on first use.
  ({ db } = await import("@/lib/db"));
  schema = await import("@/lib/db/schema");
  requests = await import("@/lib/domain/requests");
  series = await import("@/lib/domain/series");
  session = await import("@/lib/auth/session");
  reportDomain = await import("@/lib/domain/reports");
  library = await import("@/lib/domain/library");
  catalog = await import("@/lib/domain/catalog");
});

describe.skipIf(!hasDatabase)("reopening a declined report", () => {
  beforeEach(emptyDatabase);

  async function declinedReport() {
    const [account] = await db()
      .insert(schema.accounts)
      .values({
        plexAccountId: "test:report",
        username: "test",
      })
      .returning();
    const [title] = await db()
      .insert(schema.media)
      .values({
        providerId: "1",
        mediaType: "tv",
        title: "Test series",
      })
      .returning();
    const [report] = await db()
      .insert(schema.reports)
      .values({
        mediaId: title.id,
        reportedBy: account.id,
        reason: "missing_season",
        seasonNumber: 2,
        status: "rejected",
        adminNote: "Unavailable",
        acknowledgedAt: new Date(),
        closedAt: new Date(),
      })
      .returning();
    await db().insert(schema.reportFollowers).values({
      reportId: report.id,
      accountId: account.id,
    });
    return report;
  }

  it("clears the refusal and previous dates and tells the follower", async () => {
    const report = await declinedReport();
    await reportDomain.updateReportStatus(report.id, "open", "Stale note");
    const [updated] = await db()
      .select()
      .from(schema.reports)
      .where(eq(schema.reports.id, report.id));
    expect(updated).toMatchObject({
      status: "open",
      adminNote: null,
      acknowledgedAt: null,
      closedAt: null,
    });
    const [notification] = await db()
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.subjectId, report.id));
    expect(notification.payload).toMatchObject({
      status: "open",
      reason: "missing_season",
    });
    expect(notification.payload).not.toHaveProperty("note");
  });

  it("keeps the refusal intact when a newer identical ask is open", async () => {
    const report = await declinedReport();
    await db().insert(schema.reports).values({
      mediaId: report.mediaId,
      reason: report.reason,
      seasonNumber: 2,
    });
    await expect(
      reportDomain.updateReportStatus(report.id, "open"),
    ).rejects.toThrow(/reportReopenTaken/);
    const [unchanged] = await db()
      .select()
      .from(schema.reports)
      .where(eq(schema.reports.id, report.id));
    expect(unchanged).toMatchObject({
      status: "rejected",
      adminNote: "Unavailable",
    });
    expect(await db().select().from(schema.notifications)).toHaveLength(0);
  });
});

/**
 * The request lifecycle, against the table it lives in.
 *
 * The graph in `docs/product.md` is a rule, not a drawing: a status is reached
 * only from the statuses that lead to it. The two moves asserted here are the
 * ones that do real damage when allowed.
 */
describe.skipIf(!hasDatabase)("moving a request", () => {
  beforeEach(emptyDatabase);

  /** A film nobody has to fetch from a provider, and somebody asking for it. */
  async function openRequest() {
    const [account] = await db()
      .insert(schema.accounts)
      .values({
        plexAccountId: "test:1",
        username: "test",
      })
      .returning({ id: schema.accounts.id });

    const [film] = await db()
      .insert(schema.media)
      .values({ providerId: "1", mediaType: "movie", title: "Alien" })
      .returning({ id: schema.media.id });

    const [request] = await db()
      .insert(schema.mediaRequests)
      .values({ mediaId: film.id, requestedBy: account.id })
      .returning({ id: schema.mediaRequests.id });
    await db()
      .insert(schema.requestFollowers)
      .values({ requestId: request.id, accountId: account.id });

    return { accountId: account.id, mediaId: film.id, requestId: request.id };
  }

  it("walks the lifecycle forwards", async () => {
    const { requestId } = await openRequest();

    const accepted = await requests.updateRequestStatus(
      requestId,
      "accepted",
      "looking for a good copy",
    );
    expect(accepted.status).toBe("accepted");
    expect(accepted.adminNote).toBe("looking for a good copy");
  });

  it("leaves arriving to the sync, and never hands it back", async () => {
    const { requestId } = await openRequest();
    await requests.updateRequestStatus(requestId, "accepted");

    // Nobody declares a title on the server: only the index can.
    await expect(
      requests.updateRequestStatus(requestId, "available"),
    ).rejects.toThrow(/illegalTransition/);

    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:1",
      kind: "movie",
      title: "Alien",
      tmdbId: "1",
    });
    expect(await requests.closeRequestsPresentInLibrary()).toBe(1);

    await expect(
      requests.updateRequestStatus(requestId, "requested"),
    ).rejects.toThrow(/illegalTransition/);
  });

  /*
   * A title fetched, watched by nobody, and deleted to free space. The request
   * that brought it has to let go of the title, or asking for it again would
   * join a request that is over, and the staff would never see the ask.
   */
  it("frees a title deleted from the server, and marks who asks again", async () => {
    const { requestId, accountId } = await openRequest();
    await requests.updateRequestStatus(requestId, "accepted");
    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:1",
      kind: "movie",
      title: "Alien",
      tmdbId: "1",
    });
    await requests.closeRequestsPresentInLibrary();

    // Still there: nothing to retire.
    expect(await requests.retireRequestsGoneFromLibrary()).toBe(0);

    await db().delete(schema.libraryItems);
    expect(await requests.retireRequestsGoneFromLibrary()).toBe(1);
    expect(await requests.retireRequestsGoneFromLibrary()).toBe(0);
    await expect(
      requests.updateRequestStatus(requestId, "requested"),
    ).rejects.toThrow(/illegalTransition/);

    // Asking again opens a new request rather than joining the old one.
    const { tmdbProvider } = await import("@/lib/providers/tmdb");
    vi.spyOn(tmdbProvider, "details").mockResolvedValue({
      provider: "tmdb",
      providerId: "1",
      kind: "movie",
      title: "Alien",
      originalTitle: "Alien",
      overview: null,
      releaseDate: null,
      posterPath: null,
    } as never);
    const [other] = await db()
      .insert(schema.accounts)
      .values({ plexAccountId: "test:2", username: "other" })
      .returning({ id: schema.accounts.id });

    const byOther = await requests.createRequest("movie", "1", other.id);
    expect(byOther).toMatchObject({ joined: false, status: "requested" });

    let [fresh] = await requests.listRequests(["requested"]);
    expect(fresh.reasked).toBe(false);
    expect(fresh.removedAt).toBeInstanceOf(Date);

    // The member it was fetched for joins: now it is asked again.
    await requests.createRequest("movie", "1", accountId);
    [fresh] = await requests.listRequests(["requested"]);
    expect(fresh.reasked).toBe(true);

    const [old] = await requests.listRequests(["removed"]);
    expect(old.id).toBe(requestId);
    expect(old.removedAt).toBeNull();
    vi.restoreAllMocks();
  });

  it("refuses to revive a refusal, which the unique index would fail on", async () => {
    const { requestId, mediaId, accountId } = await openRequest();

    await requests.updateRequestStatus(requestId, "rejected");

    // The title is askable again, so somebody does ask: the refused row and
    // this one now both exist, and only the live one may be in the index.
    await db()
      .insert(schema.mediaRequests)
      .values({ mediaId, requestedBy: accountId });

    await expect(
      requests.updateRequestStatus(requestId, "accepted"),
    ).rejects.toThrow(/illegalTransition/);
  });

  /*
   * Two people on the queue pressing the same button, or one person pressing
   * it twice. Whichever it is, the second move is the first one again, and
   * taking it would tell the member about a step they were told about already.
   */
  it("takes one decision when the same one is sent twice", async () => {
    const { requestId } = await openRequest();

    const outcomes = await Promise.allSettled([
      requests.updateRequestStatus(requestId, "accepted"),
      requests.updateRequestStatus(requestId, "accepted"),
    ]);

    expect(outcomes.filter((one) => one.status === "fulfilled")).toHaveLength(
      1,
    );
    const refused = outcomes.find((one) => one.status === "rejected");
    expect(String(refused?.reason)).toMatch(/illegalTransition/);
  });

  it("pages the queue rather than reading all of it", async () => {
    const { mediaId, accountId } = await openRequest();
    for (let index = 2; index <= 5; index += 1) {
      const [film] = await db()
        .insert(schema.media)
        .values({
          providerId: String(index),
          mediaType: "movie",
          title: `Film ${index}`,
        })
        .returning({ id: schema.media.id });
      await db()
        .insert(schema.mediaRequests)
        .values({ mediaId: film.id, requestedBy: accountId });
    }
    void mediaId;

    expect(await requests.countRequests()).toBe(5);
    const page = await requests.listRequests(undefined, {
      limit: 2,
      offset: 0,
    });
    expect(page).toHaveLength(2);
  });
});

/**
 * The search box above the administration queues.
 *
 * Every word has to be found somewhere on the row: in the title, under the
 * name it was released with, as the provider id typed whole, in the staff's
 * note, or as the name of anybody tied to the row. The counts on the stages
 * read the same filter as the list.
 */
describe.skipIf(!hasDatabase)("searching a queue", () => {
  beforeEach(emptyDatabase);

  async function member(name: string) {
    const [account] = await db()
      .insert(schema.accounts)
      .values({ plexAccountId: `test:${name}`, username: name })
      .returning({ id: schema.accounts.id });
    return account.id;
  }

  async function title(
    providerId: string,
    name: string,
    original?: string,
    mediaType: "movie" | "tv" = "movie",
  ) {
    const [row] = await db()
      .insert(schema.media)
      .values({
        providerId,
        mediaType,
        title: name,
        originalTitle: original,
      })
      .returning({ id: schema.media.id });
    return row.id;
  }

  /** Dune, asked by kisuke and joined by rukia; Alien, asked by ichigo. */
  async function queue() {
    const kisuke = await member("kisuke");
    const rukia = await member("rukia");
    const ichigo = await member("ichigo");
    const [dune] = await db()
      .insert(schema.mediaRequests)
      .values({
        mediaId: await title("438631", "Dune"),
        requestedBy: kisuke,
      })
      .returning({ id: schema.mediaRequests.id });
    await db()
      .insert(schema.requestFollowers)
      .values([
        { requestId: dune.id, accountId: kisuke },
        { requestId: dune.id, accountId: rukia },
      ]);
    const [alien] = await db()
      .insert(schema.mediaRequests)
      .values({
        mediaId: await title("348", "Alien", "Alien, le huitième passager"),
        requestedBy: ichigo,
        status: "accepted",
        adminNote: "Looking for the 4K cut",
      })
      .returning({ id: schema.mediaRequests.id });
    await db()
      .insert(schema.requestFollowers)
      .values({ requestId: alien.id, accountId: ichigo });
  }

  async function titlesFor(search: string) {
    const rows = await requests.listRequests(
      undefined,
      undefined,
      "oldest",
      search,
    );
    return rows.map((row) => row.media.title);
  }

  it("finds a title by part of its name, case aside", async () => {
    await queue();
    expect(await titlesFor("dUn")).toEqual(["Dune"]);
    expect(await titlesFor("huitième")).toEqual(["Alien"]);
  });

  it("finds a title by its provider id typed whole, not by part of it", async () => {
    await queue();
    expect(await titlesFor("348")).toEqual(["Alien"]);
    expect(await titlesFor("34")).toEqual([]);
  });

  it("finds a row by whoever opened it or anybody waiting on it", async () => {
    await queue();
    expect(await titlesFor("kisu")).toEqual(["Dune"]);
    expect(await titlesFor("rukia")).toEqual(["Dune"]);
    expect(await titlesFor("ichigo")).toEqual(["Alien"]);
  });

  it("finds a row by the note the staff left on it", async () => {
    await queue();
    expect(await titlesFor("4k")).toEqual(["Alien"]);
  });

  it("wants every word somewhere on the row", async () => {
    await queue();
    expect(await titlesFor("dune rukia")).toEqual(["Dune"]);
    expect(await titlesFor("dune ichigo")).toEqual([]);
  });

  it("reads wildcards as themselves", async () => {
    await queue();
    expect(await titlesFor("%")).toEqual([]);
    expect(await titlesFor("_")).toEqual([]);
  });

  it("counts what it lists, stage by stage", async () => {
    await queue();
    expect(await requests.countRequests(undefined, "i")).toBe(2);
    expect(await requests.countRequests(["requested"], "ichigo")).toBe(0);
    expect(await requests.countRequests(["accepted"], "ichigo")).toBe(1);
  });

  it("cuts requests and asks to films or series, list and count alike", async () => {
    await queue();
    const kisuke = await member("urahara");
    const show = await title("1", "Bleach", undefined, "tv");
    await db()
      .insert(schema.mediaRequests)
      .values({ mediaId: show, requestedBy: kisuke });
    await db().insert(schema.reports).values({
      mediaId: show,
      reportedBy: kisuke,
      reason: "missing_season",
      seasonNumber: 2,
    });

    const { listRequests, countRequests } = requests;
    const { listReports, countReports } = reportDomain;
    const list = async (kind: "movie" | "tv") =>
      (await listRequests(undefined, undefined, "title", "", kind)).map(
        (row) => row.media.title,
      );
    expect(await list("movie")).toEqual(["Alien", "Dune"]);
    expect(await list("tv")).toEqual(["Bleach"]);
    expect(await countRequests(undefined, "", "movie")).toBe(2);
    expect(await countRequests(undefined, "dune", "tv")).toBe(0);
    expect(await countReports(undefined, "ask", "", "tv")).toBe(1);
    expect(await countReports(undefined, "ask", "", "movie")).toBe(0);
    expect(
      await listReports(undefined, undefined, "ask", "oldest", "", "movie"),
    ).toEqual([]);
  });

  it("searches reports the same way", async () => {
    const kisuke = await member("kisuke");
    const rukia = await member("rukia");
    const mediaId = await title("1", "Test series");
    const [report] = await db()
      .insert(schema.reports)
      .values({
        mediaId,
        reportedBy: kisuke,
        reason: "missing_season",
        seasonNumber: 2,
      })
      .returning({ id: schema.reports.id });
    await db()
      .insert(schema.reportFollowers)
      .values([
        { reportId: report.id, accountId: kisuke },
        { reportId: report.id, accountId: rukia },
      ]);

    expect(await reportDomain.countReports(undefined, "ask", "rukia")).toBe(1);
    expect(await reportDomain.countReports(undefined, "fault", "rukia")).toBe(
      0,
    );
    const [row] = await reportDomain.listReports(
      undefined,
      undefined,
      "ask",
      "oldest",
      "series kisuke",
    );
    expect(row?.id).toBe(report.id);
  });
});

/**
 * Several members wanting the same title.
 *
 * The queue holds one row per title, and everybody who asked is waiting on it:
 * a second ask joins rather than being refused, every step reaches everyone,
 * and leaving keeps the request alive for whoever stays.
 */
describe.skipIf(!hasDatabase)("sharing a request", () => {
  beforeEach(emptyDatabase);

  async function member(id: number) {
    const [account] = await db()
      .insert(schema.accounts)
      .values({
        plexAccountId: `test:${id}`,
        username: `member${id}`,
      })
      .returning({ id: schema.accounts.id });
    return account.id;
  }

  /** A film on the list, asked for by the first member. */
  async function askedFilm() {
    const first = await member(1);
    const [film] = await db()
      .insert(schema.media)
      .values({ providerId: "1", mediaType: "movie", title: "Alien" })
      .returning({ id: schema.media.id });
    const [request] = await db()
      .insert(schema.mediaRequests)
      .values({ mediaId: film.id, requestedBy: first })
      .returning({ id: schema.mediaRequests.id });
    await db()
      .insert(schema.requestFollowers)
      .values({ requestId: request.id, accountId: first });
    return { first, requestId: request.id };
  }

  it("joins the live request instead of refusing a second member", async () => {
    const { requestId } = await askedFilm();
    const second = await member(2);

    const outcome = await requests.createRequest("movie", "1", second);
    expect(outcome).toMatchObject({ requestId, joined: true });

    // Asking twice is still one person waiting.
    await requests.createRequest("movie", "1", second);

    const [row] = await requests.listRequests();
    expect(row.waiting).toBe(2);
    expect(await requests.countRequests()).toBe(1);
    expect(await requests.countRequestsBy(second)).toBe(1);
  });

  it("reads what is on its way apart from what has had its answer", async () => {
    const { first, requestId } = await askedFilm();
    const move = (values: Partial<typeof schema.mediaRequests.$inferInsert>) =>
      db()
        .update(schema.mediaRequests)
        .set(values)
        .where(eq(schema.mediaRequests.id, requestId));
    const halves = async () => [
      await requests.countRequestsBy(first, "live"),
      await requests.countRequestsBy(first, "settled"),
    ];
    const arrivals = async () =>
      (await requests.recentArrivalsFor(first, 8)).length;

    expect(await halves()).toEqual([1, 0]);

    // Put off for lack of room is still waited on.
    await move({ status: "postponed" });
    expect(await halves()).toEqual([1, 0]);
    expect(await arrivals()).toBe(0);

    await move({ status: "available", availableAt: new Date() });
    expect(await halves()).toEqual([0, 1]);
    expect(
      await requests.listRequestsBy(first, {
        limit: 5,
        offset: 0,
        stage: "settled",
      }),
    ).toHaveLength(1);
    expect(await arrivals()).toBe(1);

    // An arrival is news for a week, then the requests page keeps it.
    await move({ availableAt: new Date(Date.now() - 8 * 86_400_000) });
    expect(await arrivals()).toBe(0);
  });

  it("tells everyone waiting about each step", async () => {
    const { requestId } = await askedFilm();
    const second = await member(2);
    await requests.createRequest("movie", "1", second);

    await requests.updateRequestStatus(requestId, "accepted");

    const told = await db()
      .select({ accountId: schema.notifications.accountId })
      .from(schema.notifications)
      .where(eq(schema.notifications.subjectId, requestId));
    expect(told).toHaveLength(2);
  });

  /*
   * No room for it yet. The title keeps its one request, so a member finding
   * it joins rather than opens a second, and the title arriving anyway closes
   * it like any other.
   */
  it("keeps a title put off on its one request until there is room", async () => {
    const { requestId } = await askedFilm();
    await requests.updateRequestStatus(requestId, "postponed", "next month");

    const second = await member(2);
    const outcome = await requests.createRequest("movie", "1", second);
    expect(outcome).toMatchObject({
      requestId,
      joined: true,
      status: "postponed",
    });
    expect(await requests.liveRequestFor("movie", "1")).toEqual({
      status: "postponed",
      waiting: 2,
    });

    // The one live request per title is the database's rule, not the code's.
    const [film] = await db()
      .select({ id: schema.media.id })
      .from(schema.media);
    await expect(
      db().insert(schema.mediaRequests).values({ mediaId: film.id }),
    ).rejects.toThrow();

    // A member cannot take back what the administration decided.
    await expect(requests.withdrawRequest(requestId, second)).rejects.toThrow(
      /requestUnderway/,
    );

    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:1",
      kind: "movie",
      title: "Alien",
      tmdbId: "1",
    });
    expect(await requests.closeRequestsPresentInLibrary()).toBe(1);
    const [row] = await requests.listRequests();
    expect(row).toMatchObject({ status: "available", adminNote: null });
  });

  /*
   * Going back is the normal flow (ADR 0021): taken up, put off for lack of
   * room, taken up again the day there is room. The second acceptance is news
   * of its own, not a repeat of the first.
   */
  it("tells the followers every time a request is accepted again", async () => {
    const { first, requestId } = await askedFilm();

    await requests.updateRequestStatus(requestId, "accepted");
    await requests.updateRequestStatus(requestId, "postponed", "no disk");
    await requests.updateRequestStatus(requestId, "accepted");

    const told = await db()
      .select({ payload: schema.notifications.payload })
      .from(schema.notifications)
      .where(eq(schema.notifications.accountId, first))
      .orderBy(schema.notifications.createdAt);
    expect(told.map((row) => row.payload.status)).toEqual([
      "accepted",
      "postponed",
      "accepted",
    ]);
  });

  /*
   * The row's own accept opens on an empty box on a request put off, so the
   * word about room goes with it; a selection accepted with nothing typed
   * must not reach further, nor less far, than that button.
   */
  it("erases the word about room when a selection is accepted", async () => {
    const { requestId } = await askedFilm();
    await requests.updateRequestStatus(requestId, "postponed", "no disk");

    const { moveQueueItems } = await import("@/lib/domain/queue-moves");
    const outcome = await moveQueueItems(
      [{ kind: "request", id: requestId }],
      "accept",
      null,
    );
    expect(outcome).toEqual({ moved: 1, failed: [] });

    const [row] = await requests.listRequests();
    expect(row).toMatchObject({ status: "accepted", adminNote: null });
  });

  it("moves only asks as asks, whatever the selection says", async () => {
    const { first } = await askedFilm();
    const [film] = await db()
      .select({ id: schema.media.id })
      .from(schema.media);
    const [fault] = await db()
      .insert(schema.reports)
      .values({ mediaId: film.id, reportedBy: first, reason: "bad_quality" })
      .returning({ id: schema.reports.id });

    const { moveQueueItems } = await import("@/lib/domain/queue-moves");
    const outcome = await moveQueueItems(
      [{ kind: "ask", id: fault.id }],
      "accept",
    );
    expect(outcome).toEqual({
      moved: 0,
      failed: [{ id: fault.id, messageKey: "error.illegalTransition" }],
    });
    const [report] = await db()
      .select({ status: schema.reports.status })
      .from(schema.reports);
    expect(report.status).toBe("open");
  });

  it("keeps the request for those who stay, and hands it on", async () => {
    const { first, requestId } = await askedFilm();
    const second = await member(2);
    await requests.createRequest("movie", "1", second);

    const left = await requests.withdrawRequest(requestId, first);
    expect(left.removed).toBe(false);

    const [row] = await requests.listRequests();
    expect(row.waiting).toBe(1);
    expect(row.requestedBy).toBe("member2");

    // The last one leaving an untouched request takes it away with them.
    const last = await requests.withdrawRequest(requestId, second);
    expect(last.removed).toBe(true);
    expect(await requests.countRequests()).toBe(0);
  });

  it("refuses to leave once the request is taken up", async () => {
    const { first, requestId } = await askedFilm();
    await requests.updateRequestStatus(requestId, "accepted");

    await expect(requests.withdrawRequest(requestId, first)).rejects.toThrow(
      /requestUnderway/,
    );
  });
});

/**
 * Reconciliation, against the tables it compares.
 *
 * Presence goes both ways: an episode whose file is deleted stops being
 * available, so its task comes back and a report saying the series is behind
 * cannot settle itself against a calendar claiming everything is there. Both
 * directions are asserted here.
 */
describe.skipIf(!hasDatabase)("reconciling episodes", () => {
  beforeEach(emptyDatabase);

  const AIRED = "2026-01-06";
  const SCHEDULED = "2099-01-06";

  /** A tracked show whose entry on the server is known, and two episodes. */
  async function trackedShow() {
    const [show] = await db()
      .insert(schema.media)
      .values({ providerId: "42", mediaType: "tv", title: "Cowboy Bebop" })
      .returning({ id: schema.media.id });

    const [tracked] = await db()
      .insert(schema.trackedSeries)
      .values({ mediaId: show.id, plexRatingKey: "show:42", enabled: true })
      .returning({ id: schema.trackedSeries.id });

    await db()
      .insert(schema.episodes)
      .values([
        {
          seriesId: tracked.id,
          seasonNumber: 1,
          episodeNumber: 1,
          airDate: AIRED,
        },
        {
          seriesId: tracked.id,
          seasonNumber: 1,
          episodeNumber: 2,
          airDate: SCHEDULED,
        },
      ]);

    return { seriesId: tracked.id };
  }

  /** The index row the media server's sync would have written. */
  async function indexEpisode(episodeNumber: number) {
    await db()
      .insert(schema.libraryItems)
      .values({
        ratingKey: `episode:${episodeNumber}`,
        kind: "episode",
        title: `Episode ${episodeNumber}`,
        grandparentRatingKey: "show:42",
        seasonNumber: 1,
        episodeNumber,
      });
  }

  async function statuses(seriesId: string) {
    const rows = await db()
      .select({
        episodeNumber: schema.episodes.episodeNumber,
        status: schema.episodes.status,
        available: schema.episodes.plexAvailable,
      })
      .from(schema.episodes)
      .orderBy(schema.episodes.episodeNumber);
    void seriesId;
    return rows;
  }

  it("marks what has aired and is absent, and leaves the future alone", async () => {
    const { seriesId } = await trackedShow();

    const result = await series.reconcileEpisodes();
    expect(result.tasksOpened).toBe(1);

    expect(await statuses(seriesId)).toEqual([
      { episodeNumber: 1, status: "aired_missing", available: false },
      { episodeNumber: 2, status: "scheduled", available: false },
    ]);
  });

  it("closes the task when the episode arrives", async () => {
    const { seriesId } = await trackedShow();
    await series.reconcileEpisodes();

    await indexEpisode(1);
    await series.reconcileEpisodes();

    expect(await statuses(seriesId)).toEqual([
      { episodeNumber: 1, status: "available", available: true },
      { episodeNumber: 2, status: "scheduled", available: false },
    ]);

    const tasks = await db()
      .select({ status: schema.episodeTasks.status })
      .from(schema.episodeTasks);
    expect(tasks).toEqual([{ status: "done" }]);
  });

  it("takes presence back when the episode goes away again", async () => {
    const { seriesId } = await trackedShow();
    await indexEpisode(1);
    await series.reconcileEpisodes();

    // The file is deleted from the storage page, so the next sync drops the
    // index row and this pass has to notice.
    await db().delete(schema.libraryItems);
    await series.reconcileEpisodes();

    expect(await statuses(seriesId)).toEqual([
      { episodeNumber: 1, status: "aired_missing", available: false },
      { episodeNumber: 2, status: "scheduled", available: false },
    ]);

    // There is one task per episode for its whole life, so the closed one is
    // what has to carry the shortfall a second time.
    const tasks = await db()
      .select({ status: schema.episodeTasks.status })
      .from(schema.episodeTasks);
    expect(tasks).toEqual([{ status: "open" }]);
  });

  it("leaves a series it has no server entry for alone", async () => {
    const [show] = await db()
      .insert(schema.media)
      .values({ providerId: "43", mediaType: "tv", title: "Unlinked" })
      .returning({ id: schema.media.id });
    const [tracked] = await db()
      .insert(schema.trackedSeries)
      .values({ mediaId: show.id, plexRatingKey: null })
      .returning({ id: schema.trackedSeries.id });
    await db().insert(schema.episodes).values({
      seriesId: tracked.id,
      seasonNumber: 1,
      episodeNumber: 1,
      airDate: AIRED,
      plexAvailable: true,
      status: "available",
    });

    await series.reconcileEpisodes();

    // Nothing to compare against is not the same as an absence: a show whose
    // key the sync has not found yet must not have its calendar emptied.
    expect(await statuses(tracked.id)).toEqual([
      { episodeNumber: 1, status: "available", available: true },
    ]);
  });
});

/**
 * Signing in, which is one statement because it cannot be a conversation.
 *
 * Read first and written after, two browsers finishing the same first sign-in
 * in the same instant both saw no account, both inserted one, and the second
 * was refused by the unique index on the way in.
 */
describe.skipIf(!hasDatabase)("signing in with a Plex account", () => {
  beforeEach(emptyDatabase);

  const visitor = { id: "plex:99", username: "kisuke" };

  it("creates a member once and finds it again", async () => {
    const first = await session.upsertAccountFromPlex(visitor);
    expect(first.role).toBe("member");

    const again = await session.upsertAccountFromPlex(visitor);
    expect(again.id).toBe(first.id);
  });

  it("survives two first sign-ins landing together", async () => {
    const [one, two] = await Promise.all([
      session.upsertAccountFromPlex(visitor),
      session.upsertAccountFromPlex(visitor),
    ]);
    expect(one.id).toBe(two.id);

    const rows = await db().select().from(schema.accounts);
    expect(rows).toHaveLength(1);
  });

  it("keeps the role and brings the name up to date", async () => {
    const created = await session.upsertAccountFromPlex(visitor);
    await db()
      .update(schema.accounts)
      .set({ role: "assistant" })
      .where(eq(schema.accounts.id, created.id));

    const back = await session.upsertAccountFromPlex({
      ...visitor,
      username: "kisuke-renamed",
    });
    // The role somebody was given is not handed back by signing in again.
    expect(back.role).toBe("assistant");
    expect(back.username).toBe("kisuke-renamed");
  });
});

/*
 * The home figures went down when the owner's Plex password changed: the
 * sync came back, touched rows, swept others, and the figures lost what had
 * happened. What arrived stays arrived, whatever the server does next.
 */
describe.skipIf(!hasDatabase)("counting the last 30 days", () => {
  beforeEach(emptyDatabase);

  it("keeps what arrived through a sweep and a resync", async () => {
    const { plexLibrary } = await import("@/lib/providers/plex");
    const library = await import("@/lib/domain/library");
    const analytics = await import("@/lib/domain/analytics");

    const now = new Date();
    const film = {
      ratingKey: "10",
      kind: "movie" as const,
      title: "Alien",
      year: 1979,
      tmdbId: "1",
      tvdbId: null,
      imdbId: null,
      parentRatingKey: null,
      grandparentRatingKey: null,
      grandparentTitle: null,
      seasonNumber: null,
      episodeNumber: null,
      addedAt: now,
      sectionKey: "1",
    };
    const other = { ...film, ratingKey: "11", title: "Aliens", tmdbId: "2" };
    // Here for longer than anything is counted: indexed, and not an arrival.
    const old = {
      ...film,
      ratingKey: "12",
      title: "Metropolis",
      tmdbId: "3",
      addedAt: new Date(now.getTime() - 46 * 86_400_000),
    };

    vi.spyOn(plexLibrary, "sections").mockResolvedValue([
      { key: "1", title: "Films", kind: "movie" },
    ]);
    const items = vi
      .spyOn(plexLibrary, "sectionItems")
      .mockResolvedValue([film, other, old]);

    const [account] = await db()
      .insert(schema.accounts)
      .values({ plexAccountId: "test:week", username: "week" })
      .returning({ id: schema.accounts.id });
    const [title] = await db()
      .insert(schema.media)
      .values({ providerId: "1", mediaType: "movie", title: "Alien" })
      .returning({ id: schema.media.id });
    await db()
      .insert(schema.mediaRequests)
      .values({ mediaId: title.id, requestedBy: account.id });

    await library.syncLibrary();
    await requests.closeRequestsPresentInLibrary();
    expect(await analytics.monthlyStats()).toMatchObject({
      newContent: 2,
      requestsHandled: 1,
    });

    const arrived = await db().select().from(schema.libraryArrivals);
    expect(arrived.map(({ ratingKey }) => ratingKey).sort()).toEqual([
      "10",
      "11",
    ]);
    expect(await db().select().from(schema.libraryItems)).toHaveLength(3);

    // The requested film is deleted from the server, then everything resyncs.
    items.mockResolvedValue([other]);
    await library.syncLibrary();
    await requests.retireRequestsGoneFromLibrary();
    await library.syncLibrary();
    await requests.closeRequestsPresentInLibrary();

    expect(await analytics.monthlyStats()).toMatchObject({
      newContent: 2,
      requestsHandled: 1,
    });
    vi.restoreAllMocks();
  });
});

/**
 * What closes an ask, and what nothing closes.
 *
 * Every ask shares one table and one lifecycle, and the administration is only
 * offered the manual close where no job can reach the row. Get that pairing
 * wrong in either direction and an ask is either settled by a hand that could
 * not see, or stuck open for good. Both happened: an ask over a whole season
 * carries no episode number, so the rule reading the index never matched it and
 * the button was withheld all the same.
 */
describe.skipIf(!hasDatabase)("settling an ask", () => {
  beforeEach(emptyDatabase);

  /** A tracked series with one season of two episodes, both aired. */
  async function trackedSeries(options: { available: boolean }) {
    const [title] = await db()
      .insert(schema.media)
      .values({ providerId: "42", mediaType: "tv", title: "Test series" })
      .returning({ id: schema.media.id });
    const [tracked] = await db()
      .insert(schema.trackedSeries)
      .values({ mediaId: title.id, lastSyncedAt: new Date() })
      .returning({ id: schema.trackedSeries.id });
    await db()
      .insert(schema.episodes)
      .values(
        [1, 2].map((episodeNumber) => ({
          seriesId: tracked.id,
          seasonNumber: 1,
          episodeNumber,
          airDate: "2020-01-01",
          plexAvailable: options.available,
          status: options.available
            ? ("available" as const)
            : ("aired_missing" as const),
        })),
      );
    return { mediaId: title.id, seriesId: tracked.id };
  }

  async function ask(
    mediaId: string,
    reason: "missing_episode" | "missing_season" | "series_outdated",
    place: { seasonNumber?: number | null; episodeNumber?: number | null } = {},
  ) {
    const [report] = await db()
      .insert(schema.reports)
      .values({
        mediaId,
        reason,
        seasonNumber: place.seasonNumber ?? null,
        episodeNumber: place.episodeNumber ?? null,
        status: "acknowledged",
        acknowledgedAt: new Date(),
      })
      .returning({ id: schema.reports.id });
    return report.id;
  }

  async function statusOf(reportId: string) {
    const [row] = await db()
      .select({ status: schema.reports.status })
      .from(schema.reports)
      .where(eq(schema.reports.id, reportId));
    return row.status;
  }

  it("closes the rest of a season once the calendar says nothing is late", async () => {
    const short = await trackedSeries({ available: false });
    const reportId = await ask(short.mediaId, "missing_episode", {
      seasonNumber: 1,
    });

    // Still short: the ask stands, and so does the refusal to close it by hand.
    expect(await reportDomain.closeReportsSolvedByCalendar()).toBe(0);
    await expect(
      reportDomain.updateReportStatus(reportId, "resolved"),
    ).rejects.toThrow(/illegalTransition/);

    await db()
      .update(schema.episodes)
      .set({ plexAvailable: true, status: "available" })
      .where(eq(schema.episodes.seriesId, short.seriesId));

    expect(await reportDomain.closeReportsSolvedByCalendar()).toBe(1);
    expect(await statusOf(reportId)).toBe("resolved");
  });

  it("closes a series ask that named no season", async () => {
    const whole = await trackedSeries({ available: true });
    const outdated = await ask(whole.mediaId, "series_outdated");
    const nameless = await ask(whole.mediaId, "missing_season");

    expect(await reportDomain.closeReportsSolvedByCalendar()).toBe(2);
    expect(await statusOf(outdated)).toBe("resolved");
    expect(await statusOf(nameless)).toBe("resolved");
  });

  /*
   * A re-cut is filed under the provider id of the series it was cut from, and
   * no provider lists a fan edit: there is no way to know how many episodes a
   * Kai or a Yabai is supposed to have. So it is never tracked, no job can ever
   * answer for it, and the close has to be the staff's.
   */
  it("hands a re-cut's ask back to the staff, since nothing can count it", async () => {
    const [title] = await db()
      .insert(schema.media)
      .values({ providerId: "77", mediaType: "tv", title: "Naruto" })
      .returning({ id: schema.media.id });
    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:cut",
      kind: "show",
      title: "Naruto Kai",
      cutProviderId: "77",
    });
    // Neither a season nor an episode: the shape the route forces on a re-cut.
    const reportId = await ask(title.id, "missing_episode");

    expect(await reportDomain.closeReportsSolvedByLibrary()).toBe(0);
    expect(await reportDomain.closeReportsSolvedByCalendar()).toBe(0);

    const closed = await reportDomain.updateReportStatus(
      reportId,
      "resolved",
      "fetched by hand",
    );
    expect(closed.status).toBe("resolved");
  });

  it("closes one named episode from the index, and never through a re-cut", async () => {
    const [title] = await db()
      .insert(schema.media)
      .values({ providerId: "99", mediaType: "tv", title: "Black Clover" })
      .returning({ id: schema.media.id });
    const reportId = await ask(title.id, "missing_episode", {
      seasonNumber: 1,
      episodeNumber: 3,
    });

    /*
     * The show the server matched to the wrong series: it holds the re-cut,
     * files it under someone else's id, and Umbra worked the real one out into
     * `cut_provider_id`. Its episode three is not this series' episode three.
     */
    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:wrong",
      kind: "show",
      title: "Black Clover Kai",
      tmdbId: "99",
      cutProviderId: "1234",
    });
    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:wrong:e3",
      kind: "episode",
      title: "Episode 3",
      grandparentRatingKey: "plex:wrong",
      seasonNumber: 1,
      episodeNumber: 3,
    });
    expect(await reportDomain.closeReportsSolvedByLibrary()).toBe(0);

    // The series itself, as the server files it when it gets it right.
    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:right",
      kind: "show",
      title: "Black Clover",
      tmdbId: "99",
    });
    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:right:e3",
      kind: "episode",
      title: "Episode 3",
      grandparentRatingKey: "plex:right",
      seasonNumber: 1,
      episodeNumber: 3,
    });
    expect(await reportDomain.closeReportsSolvedByLibrary()).toBe(1);
    expect(await statusOf(reportId)).toBe("resolved");
  });
});

/**
 * A re-cut reads available, and nothing counts it.
 *
 * "Kai", "Yabai" and the like drop the filler and renumber what is left. The
 * media server files one under the original series, which is how a hundred
 * episodes came to be read against a thousand and the title stayed forever
 * short. The answer is not a better count, because there is no count to be had:
 * no provider lists a fan edit. So a re-cut is on the server, whole, and it
 * carries no ladder for anything to be missing from.
 *
 * The two halves of that live in SQL, which is why they are asserted here: what
 * the index answers for the id a re-cut is reachable by, and what the season
 * reads refuse to count.
 */
describe.skipIf(!hasDatabase)("a re-cut on the server", () => {
  beforeEach(emptyDatabase);

  /** "Naruto Kai", which the media server matched to nothing at all. */
  async function unmatchedCut() {
    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:kai",
      kind: "show",
      title: "Naruto Kai",
      cutProviderId: "77",
    });
    await db()
      .insert(schema.libraryItems)
      .values(
        [1, 2, 3].map((episodeNumber) => ({
          ratingKey: `plex:kai:e${episodeNumber}`,
          kind: "episode" as const,
          title: `Episode ${episodeNumber}`,
          grandparentRatingKey: "plex:kai",
          seasonNumber: 1,
          episodeNumber,
        })),
      );
  }

  it("is on the server under the id Umbra worked out for it", async () => {
    await unmatchedCut();
    // No provider id from the server at all, so every rule about presence used
    // to walk straight past it and the search offered to request the series.
    expect(await catalog.isInLibrary("tv", "77")).toBe(true);
  });

  /*
   * The series was asked for and accepted, and what arrives is its "Kai",
   * matched to nothing. Search already reads it as on the server; the request
   * has to close with it, or it waits as coming soon for ever.
   */
  it("closes the request for the series it is a cut of", async () => {
    const [account] = await db()
      .insert(schema.accounts)
      .values({ plexAccountId: "test:cut", username: "test" })
      .returning({ id: schema.accounts.id });
    const [show] = await db()
      .insert(schema.media)
      .values({ providerId: "77", mediaType: "tv", title: "Naruto" })
      .returning({ id: schema.media.id });
    await db().insert(schema.mediaRequests).values({
      mediaId: show.id,
      requestedBy: account.id,
      status: "accepted",
    });

    await unmatchedCut();
    expect((await requests.listRequests())[0]?.inLibrary).toBe(true);
    expect(await requests.closeRequestsPresentInLibrary()).toBe(1);
    expect(await requests.closeRequestsPresentInLibrary()).toBe(0);
    // And it stays closed: the retirement reads presence the same way.
    expect(await requests.retireRequestsGoneFromLibrary()).toBe(0);
    const [row] = await requests.listRequests();
    expect(row.status).toBe("available");
  });

  it("builds no ladder, for itself or for anyone else", async () => {
    await unmatchedCut();

    // Its own page states the cut instead of drawing seasons, and there is
    // nothing here for one to be drawn from.
    expect(await library.seasonsOnServer("77")).toEqual([]);
    expect([...(await library.episodeCountsBySeason("77"))]).toEqual([]);
    expect(await library.episodesOnServer("77", 1)).toEqual([]);
  });

  it("never fills the ladder of the series it was mistaken for", async () => {
    // The other case: the agent read a name it did not know and picked the
    // closest thing in its catalogue, so the row carries someone else's id.
    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:mismatched",
      kind: "show",
      title: "Black Clover Kai",
      tmdbId: "99",
      cutProviderId: "1234",
    });
    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:mismatched:e1",
      kind: "episode",
      title: "Episode 1",
      grandparentRatingKey: "plex:mismatched",
      seasonNumber: 1,
      episodeNumber: 1,
    });

    // The series the server named is not here: its page must not count this
    // edit's episodes as its own, nor read as partly present because of them.
    expect(await library.seasonsOnServer("99")).toEqual([]);
    expect([...(await library.episodeCountsBySeason("99"))]).toEqual([]);
    expect(await catalog.isInLibrary("tv", "99")).toBe(false);

    // And it answers for the series it really is a cut of.
    expect(await catalog.isInLibrary("tv", "1234")).toBe(true);
  });

  /**
   * What a search result says about it, which is the sentence a member reads.
   *
   * `decorate` is what every list goes through, and the cut is read from the
   * name the server files the show under against the names the provider gives
   * it: both are already in hand, so nothing is asked of the gateway here.
   */
  it("reads available rather than partly here", async () => {
    await unmatchedCut();
    const [result] = await catalog.decorate([
      {
        provider: "tmdb",
        providerId: "77",
        kind: "tv",
        title: "Naruto",
        originalTitle: "NARUTO",
        overview: null,
        releaseDate: "2002-10-03",
        posterPath: null,
        backdropPath: null,
        popularity: 1,
        genreIds: [],
        voteAverage: null,
        voteCount: 0,
      },
    ]);

    expect(result.alternateCut).toBe("kai");
    // Not "partial": the shortfall a thousand broadcasts would show against a
    // hundred files is the edit, not something anyone can fetch.
    expect(result.availability).toBe("available");
  });

  it("seeds the personal shelf under the id Umbra worked out", async () => {
    await unmatchedCut();
    const [account] = await db()
      .insert(schema.accounts)
      .values({ plexAccountId: "plex-viewer", username: "Viewer" })
      .returning({ id: schema.accounts.id });
    const { plexLibrary } = await import("@/lib/providers/plex");
    const discovery = await import("@/lib/domain/discovery");
    vi.spyOn(plexLibrary, "watchHistory").mockResolvedValue([
      {
        ratingKey: "plex:kai:e2",
        grandparentRatingKey: "plex:kai",
        kind: "episode",
      },
    ]);

    try {
      // The server gives the cut no provider id: the shelf has to use the one
      // Umbra matched, or the one title this member watched is left out.
      const { history } = await discovery.recentTitles(account.id);
      expect(history).toEqual([{ kind: "tv", providerId: "77" }]);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("gives way to the series itself when the server holds both", async () => {
    await unmatchedCut();
    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:naruto",
      kind: "show",
      title: "Naruto",
      tmdbId: "77",
    });
    await db().insert(schema.libraryItems).values({
      ratingKey: "plex:naruto:e1",
      kind: "episode",
      title: "Episode 1",
      grandparentRatingKey: "plex:naruto",
      seasonNumber: 1,
      episodeNumber: 1,
    });

    // The ladder is the series', and it counts the series' episode alone: the
    // three the edit keeps are a different numbering.
    expect(await library.seasonsOnServer("77")).toEqual([1]);
    expect([...(await library.episodeCountsBySeason("77"))]).toEqual([[1, 1]]);
  });
});

/*
 * An ask for the rest of a season is measured on every administration page
 * that lists it. A series under watch already holds that calendar, so the page
 * reads it rather than asking the gateway once per row.
 */
describe.skipIf(!hasDatabase)("measuring a season asked for", () => {
  beforeEach(emptyDatabase);

  it("reads the tracker's calendar and asks the provider about nothing", async () => {
    const { tmdbProvider } = await import("@/lib/providers/tmdb");
    const { seasonGaps } = await import("@/lib/domain/season-gap");
    const provider = vi.spyOn(tmdbProvider, "seasonEpisodes");

    const [show] = await db()
      .insert(schema.media)
      .values({ providerId: "42", mediaType: "tv", title: "Cowboy Bebop" })
      .returning({ id: schema.media.id });
    const [tracked] = await db()
      .insert(schema.trackedSeries)
      .values({ mediaId: show.id, lastSyncedAt: new Date() })
      .returning({ id: schema.trackedSeries.id });
    await db()
      .insert(schema.episodes)
      .values(
        [1, 2, 3, 4].map((episodeNumber) => ({
          seriesId: tracked.id,
          seasonNumber: 1,
          episodeNumber,
          airDate: episodeNumber < 4 ? "2026-01-06" : "2099-01-06",
        })),
      );
    await db()
      .insert(schema.libraryItems)
      .values([
        { ratingKey: "show:42", kind: "show", title: "Bebop", tmdbId: "42" },
        {
          ratingKey: "show:42:e1",
          kind: "episode",
          title: "Episode 1",
          grandparentRatingKey: "show:42",
          seasonNumber: 1,
          episodeNumber: 1,
        },
      ]);

    try {
      const ask = {
        reason: "missing_episode" as const,
        seasonNumber: 1,
        episodeNumber: null,
        media: { providerId: "42" },
      };
      const gaps = await seasonGaps([
        { ...ask, id: "ask" },
        // A single episode has no gap to measure.
        { ...ask, id: "episode", episodeNumber: 2 },
      ]);

      // Two aired and absent, the one still to come left out.
      expect(gaps.get("ask")).toEqual({
        missing: 2,
        held: 1,
        aired: 3,
        codes: "S01E02-S01E03",
      });
      expect(gaps.has("episode")).toBe(false);
      expect(provider).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });
});

/*
 * A question belongs to the note that carries it, and only one is open at a
 * time. Opening the poll of a draft rang every member's bell for a note none of
 * them could read; two publications at once left two questions open.
 */
describe.skipIf(!hasDatabase)("opening a poll", () => {
  beforeEach(emptyDatabase);

  async function pollOn(published: boolean) {
    const polls = await import("@/lib/domain/polls");
    const [note] = await db()
      .insert(schema.announcements)
      .values({ title: "Note", content: "Body", published })
      .returning();
    const poll = await polls.attachPoll({
      announcementId: note.id,
      question: "Which one?",
      options: ["One", "Two"],
    });
    const [option] = await db()
      .select()
      .from(schema.pollOptions)
      .where(eq(schema.pollOptions.pollId, poll.id))
      .limit(1);
    return { polls, note, poll, option };
  }

  it("refuses to open the question of a draft", async () => {
    const { polls, poll } = await pollOn(false);
    await expect(polls.setPollActive(poll.id, true)).rejects.toMatchObject({
      messageKey: "error.pollNotPublished",
    });
    const [row] = await db()
      .select()
      .from(schema.polls)
      .where(eq(schema.polls.id, poll.id));
    expect(row.active).toBe(false);
  });

  it("takes no vote on the question of a draft", async () => {
    const { polls, poll, option } = await pollOn(false);
    // Opened behind the note's back, as a withdrawal by other means would.
    await db()
      .update(schema.polls)
      .set({ active: true })
      .where(eq(schema.polls.id, poll.id));
    const [account] = await db()
      .insert(schema.accounts)
      .values({ plexAccountId: "test:vote", username: "voter" })
      .returning();
    await expect(
      polls.castVote(poll.id, option.id, account.id),
    ).rejects.toMatchObject({ messageKey: "error.pollNotFound" });
  });

  it("opens the question of a published note", async () => {
    const { polls, poll } = await pollOn(true);
    const row = await polls.setPollActive(poll.id, true, { notify: false });
    expect(row.active).toBe(true);
  });

  it("keeps a single question open, whatever writes it", async () => {
    const first = await pollOn(true);
    const second = await pollOn(true);
    await first.polls.setPollActive(first.poll.id, true, { notify: false });
    await expect(
      db()
        .update(schema.polls)
        .set({ active: true })
        .where(eq(schema.polls.id, second.poll.id)),
    ).rejects.toThrow();
  });
});

/*
 * The genres a member leans towards are counted in SQL, a title once however
 * often it was played, and only the totals come back.
 */
describe.skipIf(!hasDatabase)("weighing a taste profile", () => {
  beforeEach(emptyDatabase);

  it("counts each title once, an episode against its show", async () => {
    const { plexLibrary } = await import("@/lib/providers/plex");
    const taste = await import("@/lib/domain/taste");
    const [account] = await db()
      .insert(schema.accounts)
      .values({ plexAccountId: "plex-taste", username: "Taste" })
      .returning({ id: schema.accounts.id });
    await db()
      .insert(schema.libraryItems)
      .values([
        { ratingKey: "film", kind: "movie", title: "A", genreIds: [18, 35] },
        { ratingKey: "show", kind: "show", title: "B", genreIds: [18] },
        {
          ratingKey: "show:e1",
          kind: "episode",
          title: "E1",
          grandparentRatingKey: "show",
          seasonNumber: 1,
          episodeNumber: 1,
        },
      ]);
    vi.spyOn(plexLibrary, "watchHistory").mockResolvedValue([
      { ratingKey: "film", grandparentRatingKey: null, kind: "movie" },
      { ratingKey: "film", grandparentRatingKey: null, kind: "movie" },
      { ratingKey: "show:e1", grandparentRatingKey: "show", kind: "episode" },
      { ratingKey: "show:e1", grandparentRatingKey: "show", kind: "episode" },
    ]);

    try {
      expect(
        await taste.refreshTasteProfile({
          id: account.id,
          plexAccountId: "plex-taste",
        }),
      ).toBe(3);
      const rows = await db()
        .select({
          mediaKind: schema.tasteProfiles.mediaKind,
          genreId: schema.tasteProfiles.genreId,
          weight: schema.tasteProfiles.weight,
        })
        .from(schema.tasteProfiles)
        .orderBy(schema.tasteProfiles.mediaKind, schema.tasteProfiles.genreId);
      expect(rows).toEqual([
        { mediaKind: "movie", genreId: 18, weight: 1 },
        { mediaKind: "movie", genreId: 35, weight: 1 },
        { mediaKind: "tv", genreId: 18, weight: 1 },
      ]);
    } finally {
      vi.restoreAllMocks();
    }
  });
});

describe.skipIf(!hasDatabase)("titles the provider keeps refusing", () => {
  beforeEach(emptyDatabase);

  const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);

  async function trackedSeries(
    title: string,
    dates: { lastSyncedAt?: Date; syncAttemptedAt?: Date },
  ) {
    const [show] = await db()
      .insert(schema.media)
      .values({ providerId: title, mediaType: "tv", title })
      .returning({ id: schema.media.id });
    const [row] = await db()
      .insert(schema.trackedSeries)
      .values({ mediaId: show.id, enabled: true, ...dates })
      .returning({ id: schema.trackedSeries.id });
    return row.id;
  }

  it("does not bring a failing series back before a healthy one", async () => {
    await trackedSeries("failing", {
      lastSyncedAt: hoursAgo(48),
      syncAttemptedAt: hoursAgo(13),
    });
    await trackedSeries("healthy", { lastSyncedAt: hoursAgo(14) });

    const due = await series.seriesDueForSync();
    expect(due.map((row) => row.title)).toEqual(["healthy", "failing"]);
  });

  it("waits half a day after a refused attempt, like after a sync", async () => {
    const failing = await trackedSeries("failing", {});
    await trackedSeries("never", {});

    await series.markSeriesSyncAttempted(failing);

    const due = await series.seriesDueForSync();
    expect(due.map((row) => row.title)).toEqual(["never"]);
  });

  async function acceptedSeriesRequest() {
    const [show] = await db()
      .insert(schema.media)
      .values({ providerId: "77", mediaType: "tv", title: "Announced" })
      .returning({ id: schema.media.id });
    const [request] = await db()
      .insert(schema.mediaRequests)
      .values({ mediaId: show.id, status: "accepted" })
      .returning({ id: schema.mediaRequests.id });
    return request.id;
  }

  async function trackAttemptedAt(requestId: string) {
    const [row] = await db()
      .select({ at: schema.mediaRequests.trackAttemptedAt })
      .from(schema.mediaRequests)
      .where(eq(schema.mediaRequests.id, requestId));
    return row.at;
  }

  it("stamps a request whose series the provider refuses, and waits", async () => {
    const { tmdbProvider } = await import("@/lib/providers/tmdb");
    const { UpstreamError } = await import("@/lib/errors");
    const requestId = await acceptedSeriesRequest();
    const details = vi.spyOn(tmdbProvider, "seriesDetails").mockRejectedValue(
      new UpstreamError("tmdb-v3", "status 404 on /tv/77", {
        origin: "upstream",
        status: 404,
      }),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      expect(await series.trackAcceptedSeries()).toBe(0);
      expect(await trackAttemptedAt(requestId)).not.toBeNull();

      // Not asked again on the next cycle.
      expect(await series.trackAcceptedSeries()).toBe(0);
      expect(details).toHaveBeenCalledTimes(1);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("stops on a quota reached, and stamps nothing", async () => {
    const { tmdbProvider } = await import("@/lib/providers/tmdb");
    const { RateLimitedError } = await import("@/lib/errors");
    const requestId = await acceptedSeriesRequest();
    vi.spyOn(tmdbProvider, "seriesDetails").mockRejectedValue(
      new RateLimitedError("30"),
    );

    try {
      await expect(series.trackAcceptedSeries()).rejects.toBeInstanceOf(
        RateLimitedError,
      );
      expect(await trackAttemptedAt(requestId)).toBeNull();
    } finally {
      vi.restoreAllMocks();
    }
  });

  async function indexedTitle() {
    const [row] = await db()
      .insert(schema.libraryItems)
      .values({
        ratingKey: "film:1",
        kind: "movie",
        title: "Film",
        tmdbId: "550",
      })
      .returning({ id: schema.libraryItems.id });
    return row.id;
  }

  async function enrichedAt(id: string) {
    const [row] = await db()
      .select({ at: schema.libraryItems.enrichedAt })
      .from(schema.libraryItems)
      .where(eq(schema.libraryItems.id, id));
    return row.at;
  }

  it("leaves a title unstamped for the next run when the gateway is down", async () => {
    const { tmdbProvider } = await import("@/lib/providers/tmdb");
    const { UpstreamError } = await import("@/lib/errors");
    const id = await indexedTitle();
    vi.spyOn(tmdbProvider, "details").mockRejectedValue(
      new UpstreamError("tmdb-v3", "no answer within 40 s", {
        origin: "network",
      }),
    );

    try {
      await expect(library.enrichLibraryPosters()).rejects.toBeInstanceOf(
        UpstreamError,
      );
      expect(await enrichedAt(id)).toBeNull();
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("parks a title the provider itself refused", async () => {
    const { tmdbProvider } = await import("@/lib/providers/tmdb");
    const { UpstreamError } = await import("@/lib/errors");
    const id = await indexedTitle();
    vi.spyOn(tmdbProvider, "details").mockRejectedValue(
      new UpstreamError("tmdb-v3", "status 404 on /movie/550", {
        origin: "upstream",
        status: 404,
      }),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      expect(await library.enrichLibraryPosters()).toBe(0);
      expect(await enrichedAt(id)).not.toBeNull();
    } finally {
      vi.restoreAllMocks();
    }
  });
});

describe.skipIf(!hasDatabase)("titles the provider has dropped", () => {
  beforeEach(emptyDatabase);

  /** A series refused, and followed by the tracker, as a merged season is. */
  async function refusedSeries(
    providerId: string,
    status: "rejected" | "accepted" = "rejected",
  ) {
    const [row] = await db()
      .insert(schema.media)
      .values({ providerId, mediaType: "tv", title: `Series ${providerId}` })
      .returning({ id: schema.media.id });
    await db().insert(schema.mediaRequests).values({ mediaId: row.id, status });
    await db().insert(schema.trackedSeries).values({ mediaId: row.id });
    return row.id;
  }

  const titles = async () =>
    (await db().select().from(schema.media)).map((row) => row.providerId);

  /** Puts everything the pass wrote a day and a bit into the past. */
  const aDayGoesBy = () =>
    db().execute(sql`
      UPDATE media SET checked_at = checked_at - interval '25 hours',
                       missing_since = missing_since - interval '25 hours'`);

  /** The provider knows every title but these. */
  async function providerWithout(...gone: string[]) {
    const { tmdbProvider } = await import("@/lib/providers/tmdb");
    const { UpstreamError } = await import("@/lib/errors");
    vi.spyOn(console, "info").mockImplementation(() => {});
    return vi
      .spyOn(tmdbProvider, "details")
      .mockImplementation(async (kind, providerId) => {
        if (gone.includes(providerId))
          throw new UpstreamError("tmdb-v3", `status 404 on ${providerId}`, {
            origin: "upstream",
            status: 404,
          });
        return { kind, providerId } as never;
      });
  }

  const pass = async () =>
    (await import("@/lib/domain/dead-titles")).removeDeadTitles();

  afterEach(() => vi.restoreAllMocks());

  it("deletes one, with all it holds, once it is missing a day later", async () => {
    await refusedSeries("1");
    await refusedSeries("2");
    await providerWithout("1");

    expect(await pass()).toBe(0);
    expect(await pass()).toBe(0);
    await aDayGoesBy();
    expect(await pass()).toBe(1);
    expect(await titles()).toEqual(["2"]);
    expect(await db().select().from(schema.mediaRequests)).toHaveLength(1);
    expect(await db().select().from(schema.trackedSeries)).toHaveLength(1);
  });

  it("forgets the absence of a title that comes back", async () => {
    await refusedSeries("1");
    await providerWithout("1");
    await pass();
    await aDayGoesBy();
    vi.restoreAllMocks();
    await providerWithout();

    expect(await pass()).toBe(0);
    const [row] = await db().select().from(schema.media);
    expect(row.missingSince).toBeNull();
  });

  it("keeps what is still asked for, reported, or on the server", async () => {
    await refusedSeries("1", "accepted");
    const reported = await refusedSeries("2");
    await db()
      .insert(schema.reports)
      .values({ mediaId: reported, reason: "missing_season", seasonNumber: 2 });
    await refusedSeries("3");
    await db().insert(schema.libraryItems).values({
      ratingKey: "show:3",
      kind: "show",
      title: "Series 3",
      tmdbId: "3",
    });
    await providerWithout("1", "2", "3");

    await pass();
    await aDayGoesBy();
    expect(await pass()).toBe(0);
    expect((await titles()).sort()).toEqual(["1", "2", "3"]);
  });

  it("believes no absence when a title that exists is not found either", async () => {
    await refusedSeries("1");
    await providerWithout("1", "550");

    await expect(pass()).rejects.toThrow();
    const [row] = await db().select().from(schema.media);
    expect(row.missingSince).toBeNull();
    expect(row.checkedAt).toBeNull();
  });
});

describe.skipIf(!hasDatabase)("the featured note and the news dot", () => {
  let announcements: typeof import("@/lib/domain/announcements");
  let uploads: typeof import("@/lib/domain/uploads");
  let uploadsDirectory: string;

  beforeAll(async () => {
    if (!hasDatabase) return;
    const { mkdtemp } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { resetEnvCache } = await import("@/lib/env");
    uploadsDirectory = await mkdtemp(path.join(tmpdir(), "umbra-db-uploads-"));
    process.env.UPLOADS_PATH = uploadsDirectory;
    resetEnvCache();
    announcements = await import("@/lib/domain/announcements");
    uploads = await import("@/lib/domain/uploads");
  });

  beforeEach(emptyDatabase);

  async function note(
    values: Partial<typeof schema.announcements.$inferInsert> = {},
  ) {
    const [row] = await db()
      .insert(schema.announcements)
      .values({
        title: "A note",
        content: "Body",
        published: true,
        publishedAt: new Date(),
        ...values,
      })
      .returning();
    return row;
  }

  async function member(name = "reader") {
    const [row] = await db()
      .insert(schema.accounts)
      .values({ plexAccountId: `test:${name}`, username: name })
      .returning();
    return row;
  }

  it("refuses a second pinned note at the database", async () => {
    await note({ featured: true });
    await expect(note({ featured: true })).rejects.toThrow();
  });

  it("refuses a pinned draft at the database", async () => {
    await expect(
      note({ featured: true, published: false, publishedAt: null }),
    ).rejects.toThrow();
  });

  it("moves the pin rather than refusing it, through the domain", async () => {
    const first = await note({ featured: true });
    const second = await note();
    await announcements.updateAnnouncement(second.id, {
      featured: { until: null },
    });
    const pinned = await db()
      .select({ id: schema.announcements.id })
      .from(schema.announcements)
      .where(eq(schema.announcements.featured, true));
    expect(pinned).toEqual([{ id: second.id }]);
    expect((await announcements.featuredAnnouncement())?.id).toBe(second.id);
    expect(first.id).not.toBe(second.id);
  });

  it("stops showing a pin past its date, with nothing run to take it down", async () => {
    await note({
      featured: true,
      featuredUntil: new Date(Date.now() - 60_000),
    });
    expect(await announcements.featuredAnnouncement()).toBeNull();

    await db()
      .update(schema.announcements)
      .set({
        featuredUntil: new Date(Date.now() + 60_000),
      });
    expect(await announcements.featuredAnnouncement()).not.toBeNull();
  });

  it("takes the pin off a note that is withdrawn", async () => {
    const pinned = await note({ featured: true });
    await announcements.updateAnnouncement(pinned.id, { published: false });
    const [row] = await db()
      .select({ featured: schema.announcements.featured })
      .from(schema.announcements)
      .where(eq(schema.announcements.id, pinned.id));
    expect(row.featured).toBe(false);
  });

  it("refuses a fundraiser without the address of its page", async () => {
    await expect(
      announcements.createAnnouncement({
        title: "Fundraiser",
        content: "What it is for",
        category: "funding",
        published: false,
      }),
    ).rejects.toMatchObject({ messageKey: "error.fundingNeedsLink" });

    const funding = await note({
      category: "funding",
      linkUrl: "https://example.org/pot",
    });
    await expect(
      announcements.updateAnnouncement(funding.id, { link: null }),
    ).rejects.toMatchObject({ messageKey: "error.fundingNeedsLink" });
  });

  it("attaches a stored visual with its own size, and refuses one that is not there", async () => {
    const sharp = (await import("sharp")).default;
    const stored = await uploads.storeUpload(
      await sharp({
        create: { width: 90, height: 30, channels: 3, background: "#c80" },
      })
        .png()
        .toBuffer(),
    );
    const { id } = await announcements.createAnnouncement({
      title: "With a picture",
      content: "Body",
      category: "information",
      published: false,
      image: { key: stored.key, alt: "An ochre band" },
    });
    const [row] = await db()
      .select()
      .from(schema.announcements)
      .where(eq(schema.announcements.id, id));
    expect(row).toMatchObject({
      imageKey: stored.key,
      imageWidth: 90,
      imageHeight: 30,
      imageAlt: "An ochre band",
    });

    // A draft's picture is for the staff alone.
    expect(await uploads.canReadUpload(stored.key, { role: "member" })).toBe(
      false,
    );
    expect(await uploads.canReadUpload(stored.key, { role: "assistant" })).toBe(
      true,
    );
    await announcements.updateAnnouncement(id, { published: true });
    expect(await uploads.canReadUpload(stored.key, { role: "member" })).toBe(
      true,
    );

    await expect(
      announcements.createAnnouncement({
        title: "Missing picture",
        content: "Body",
        category: "information",
        published: false,
        image: { key: "e".repeat(64), alt: "Nothing" },
      }),
    ).rejects.toMatchObject({ messageKey: "error.imageMissing" });
  });

  it("refuses a visual without words at the database", async () => {
    await expect(
      note({
        imageKey: "f".repeat(64),
        imageWidth: 10,
        imageHeight: 10,
        imageAlt: "  ",
      }),
    ).rejects.toThrow();
  });

  it("keeps a visual a note still names when the sweep runs", async () => {
    const { readdir, utimes } = await import("node:fs/promises");
    const path = await import("node:path");
    const sharp = (await import("sharp")).default;
    const make = (background: string) =>
      sharp({ create: { width: 20, height: 20, channels: 3, background } })
        .png()
        .toBuffer();
    const kept = await uploads.storeUpload(await make("#123"));
    const orphan = await uploads.storeUpload(await make("#456"));
    await note({
      imageKey: kept.key,
      imageWidth: kept.width,
      imageHeight: kept.height,
      imageAlt: "Kept",
    });
    const old = new Date(Date.now() - 2 * 86_400_000);
    for (const key of [kept.key, orphan.key])
      await utimes(path.join(uploadsDirectory, `${key}.webp`), old, old);

    expect(await uploads.sweepOrphanUploads()).toBe(1);
    const left = await readdir(uploadsDirectory);
    expect(left).toContain(`${kept.key}.webp`);
    expect(left).not.toContain(`${orphan.key}.webp`);
    // A second pass finds nothing left to do.
    expect(await uploads.sweepOrphanUploads()).toBe(0);
  });

  it("lights the dot for a note published since the last visit, and only then", async () => {
    const reader = await member();
    // Nothing published: nothing to read.
    expect(await announcements.hasUnreadNews(reader.id)).toBe(false);

    const first = await note({ publishedAt: new Date(Date.now() - 60_000) });
    // Never opened the feed: everything there is new.
    expect(await announcements.hasUnreadNews(reader.id)).toBe(true);

    await announcements.markNewsSeen(reader.id, first.publishedAt!);
    expect(await announcements.hasUnreadNews(reader.id)).toBe(false);

    // A draft is news to nobody.
    await note({ published: false, publishedAt: null });
    expect(await announcements.hasUnreadNews(reader.id)).toBe(false);

    await note({ publishedAt: new Date() });
    expect(await announcements.hasUnreadNews(reader.id)).toBe(true);
  });

  it("never moves the seen marker backwards, nor past now", async () => {
    const reader = await member();
    const seen = async () =>
      (
        await db()
          .select({ at: schema.accounts.newsSeenAt })
          .from(schema.accounts)
          .where(eq(schema.accounts.id, reader.id))
      )[0].at;

    const recent = new Date(Date.now() - 1000);
    await announcements.markNewsSeen(reader.id, recent);
    await announcements.markNewsSeen(
      reader.id,
      new Date(Date.now() - 86_400_000),
    );
    expect((await seen())?.getTime()).toBe(recent.getTime());

    await announcements.markNewsSeen(
      reader.id,
      new Date(Date.now() + 86_400_000),
    );
    expect((await seen())!.getTime()).toBeLessThanOrEqual(Date.now());
    // A note published after the call is still unread.
    await note({ publishedAt: new Date(Date.now() + 5_000) });
    expect(await announcements.hasUnreadNews(reader.id)).toBe(true);
  });
});

/**
 * The journal is paged by month over a feed ordered by note, so the slice each
 * page reads is worked out from counts: off by one, and a month would show
 * somebody else's notes or none.
 */
describe.skipIf(!hasDatabase)("the journal", () => {
  beforeEach(emptyDatabase);

  const now = new Date(2026, 11, 23, 12);
  let journal: typeof import("@/lib/domain/journal");
  beforeAll(async () => {
    journal = await import("@/lib/domain/journal");
  });

  async function member(username = "Alexandre") {
    const [account] = await db()
      .insert(schema.accounts)
      .values({ plexAccountId: `test:${username}`, username })
      .returning();
    return account.id;
  }

  async function note(
    title: string,
    publishedAt: Date,
    values: Partial<typeof schema.announcements.$inferInsert> = {},
  ) {
    const [row] = await db()
      .insert(schema.announcements)
      .values({
        title,
        content: "Text",
        published: true,
        publishedAt,
        ...values,
      })
      .returning();
    return row.id;
  }

  async function arrived(
    ratingKey: string,
    addedAt: Date,
    values: Partial<typeof schema.libraryItems.$inferInsert> = {},
  ) {
    await db()
      .insert(schema.libraryItems)
      .values({
        ratingKey,
        kind: "movie",
        title: ratingKey,
        tmdbId: ratingKey,
        posterPath: `/${ratingKey}.jpg`,
        addedAt,
        ...values,
      });
  }

  it("files every note under its month, across pages, without the front one", async () => {
    const id = await member();
    const front = await note("front", new Date(2026, 11, 22));
    await note("dec", new Date(2026, 11, 1, 0, 5));
    await note("nov late", new Date(2026, 10, 30, 23, 55));
    await note("nov early", new Date(2026, 10, 2));
    await note("sep", new Date(2026, 8, 9));
    await note("aug", new Date(2026, 7, 9));
    await note("draft", new Date(2026, 6, 9), { published: false });

    const read = async (page: number) => {
      const { months, page: at } = await journal.journal(id, page, front, now);
      return {
        count: at.pageCount,
        months: months.map((month) => [
          month.key,
          month.notes.map((entry) => entry.title),
        ]),
      };
    };
    expect(await read(1)).toEqual({
      count: 2,
      months: [
        ["2026-12", ["dec"]],
        ["2026-11", ["nov late", "nov early"]],
        ["2026-09", ["sep"]],
      ],
    });
    expect((await read(2)).months).toEqual([["2026-08", ["aug"]]]);
  });

  it("lets only the last two months stand on their arrivals", async () => {
    const id = await member();
    await arrived("1", new Date(2026, 11, 20));
    await arrived("2", new Date(2026, 10, 20));
    await arrived("3", new Date(2026, 9, 20));

    const { months } = await journal.journal(id, 1, undefined, now);
    expect(months.map((month) => month.key)).toEqual(["2026-12", "2026-11"]);
    // November began before the rows behind its count were all kept.
    expect(months[0].arrivals).toBe(0);
    expect(months[1].arrivals).toBeNull();
  });

  it("hangs one openable poster per title, newest first", async () => {
    const id = await member();
    await arrived("1", new Date(2026, 11, 2));
    await arrived("2", new Date(2026, 11, 3), { kind: "show" });
    await arrived("2bis", new Date(2026, 11, 4), { kind: "show", tmdbId: "2" });
    await arrived("episode", new Date(2026, 11, 5), { kind: "episode" });
    await arrived("bare", new Date(2026, 11, 5), { posterPath: null });
    await arrived("unmatched", new Date(2026, 11, 5), { tmdbId: null });

    const { months } = await journal.journal(id, 1, undefined, now);
    expect(
      months[0].titles.map(({ kind, providerId }) => [kind, providerId]),
    ).toEqual([
      ["tv", "2"],
      ["movie", "1"],
    ]);
  });

  it("offers the newest recent fundraiser, unless it leads the page", async () => {
    const id = await member();
    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
    const funding = { category: "funding" as const };
    await note("old", daysAgo(60), funding);
    expect(await journal.currentFundraiser(id)).toBeNull();

    const recent = await note("recent", daysAgo(10), funding);
    await note("newer", daysAgo(1));
    expect((await journal.currentFundraiser(id))?.id).toBe(recent);
    expect(await journal.currentFundraiser(id, recent)).toBeNull();
  });

  it("counts a member's own share and nobody else's", async () => {
    const id = await member();
    const other = await member("Alexandre 2");
    const add = async (
      providerId: string,
      status: "available" | "requested",
      followers: string[],
    ) => {
      const [title] = await db()
        .insert(schema.media)
        .values({ providerId, mediaType: "movie", title: providerId })
        .returning();
      const [ask] = await db()
        .insert(schema.mediaRequests)
        .values({ mediaId: title.id, status })
        .returning();
      await db()
        .insert(schema.requestFollowers)
        .values(
          followers.map((accountId) => ({ requestId: ask.id, accountId })),
        );
    };
    await add("1", "available", [id, other]);
    await add("2", "requested", [id]);
    await add("3", "available", [other]);

    const about = await note("question", new Date());
    const [question] = await db()
      .insert(schema.polls)
      .values({ announcementId: about, question: "?", active: true })
      .returning();
    const [option] = await db()
      .insert(schema.pollOptions)
      .values({ pollId: question.id, label: "a", position: 0 })
      .returning();
    await db()
      .insert(schema.votes)
      .values({ pollId: question.id, optionId: option.id, accountId: other });

    expect(await journal.memberShare(id)).toMatchObject({
      titles: 1,
      votes: 0,
    });
    expect(await journal.memberShare(other)).toMatchObject({
      titles: 2,
      votes: 1,
    });
  });
});

describe.skipIf(!hasDatabase)("the tracker as the page reads it", () => {
  beforeEach(emptyDatabase);

  const day = (offset: number) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  };

  /** A show and its episodes, as [season, number, days from now, status]. */
  async function show(
    title: string,
    values: { enabled?: boolean; providerStatus?: string },
    list: [
      number,
      number,
      number,
      "available" | "aired_missing" | "scheduled",
    ][],
  ) {
    const [item] = await db()
      .insert(schema.media)
      .values({ providerId: title, mediaType: "tv", title })
      .returning({ id: schema.media.id });
    const [tracked] = await db()
      .insert(schema.trackedSeries)
      .values({ mediaId: item.id, ...values })
      .returning({ id: schema.trackedSeries.id });
    for (const [seasonNumber, episodeNumber, offset, status] of list) {
      const [episode] = await db()
        .insert(schema.episodes)
        .values({
          seriesId: tracked.id,
          seasonNumber,
          episodeNumber,
          airDate: day(offset),
          status,
          plexAvailable: status === "available",
        })
        .returning({ id: schema.episodes.id });
      if (status === "aired_missing")
        await db()
          .insert(schema.episodeTasks)
          .values({ episodeId: episode.id });
    }
  }

  async function shelf() {
    await show("Quiet", { providerStatus: "Ended", enabled: false }, [
      [1, 1, -900, "available"],
    ]);
    await show("Later", {}, [[1, 1, 9, "scheduled"]]);
    await show("Sooner", {}, [[1, 1, 2, "scheduled"]]);
    await show("Held", { enabled: false }, [[1, 1, -5, "available"]]);
    await show("Late", {}, [[1, 1, -3, "aired_missing"]]);
    await show("Latest", {}, [
      [1, 1, -800, "aired_missing"],
      [2, 1, -400, "available"],
      [3, 1, -30, "available"],
    ]);
  }

  const all = { filter: "all", limit: 30, offset: 0 } as const;

  it("puts the oldest gap first, then the next broadcast, then the rest", async () => {
    await shelf();
    const shows = await series.listTracker(all);
    expect(shows.map(({ title }) => title)).toEqual([
      "Latest",
      "Late",
      "Sooner",
      "Later",
      "Held",
      "Quiet",
    ]);
    const slice = await series.listTracker({ ...all, limit: 2, offset: 2 });
    expect(slice.map(({ title }) => title)).toEqual(["Sooner", "Later"]);
  });

  it("reads the season on the air and the ones that lack something", async () => {
    await shelf();
    const [latest] = await series.listTracker(all);
    expect(latest.seasons.map(({ number }) => number)).toEqual([1, 3]);
    expect(latest.missing).toBe(1);
  });

  it("counts what each filter holds, search included", async () => {
    await shelf();
    expect(await series.countTracker()).toEqual({
      all: 6,
      behind: 2,
      airing: 4,
      ended: 1,
      paused: 1,
    });
    expect((await series.countTracker(["late"])).all).toBe(3);
    const behind = await series.listTracker({ ...all, filter: "behind" });
    expect(behind).toHaveLength(2);
  });
});

describe.skipIf(!hasDatabase)("running one step alone", () => {
  beforeEach(emptyDatabase);

  it("runs that one, and holds the cycle while it does", async () => {
    const jobs = await import("@/lib/jobs");
    const alone = await jobs.startSyncCycle("episode-reconcile");
    expect(await jobs.startSyncCycle()).toBeNull();
    expect(await alone?.finished).toEqual([
      { job: "episode-reconcile", items: 0 },
    ]);

    const status = await jobs.syncStatus();
    expect(status.cycle).toBeNull();
    // A step alone is not a pass.
    expect(status.lastPassAt).toBeNull();
    expect(
      status.steps.find(({ jobName }) => jobName === "episode-reconcile")?.last
        ?.status,
    ).toBe("success");
  });

  it("says since when a step fails, past the runs it lists", async () => {
    const jobs = await import("@/lib/jobs");
    const at = (hours: number) => new Date(Date.now() - hours * 3_600_000);
    await db()
      .insert(schema.jobRuns)
      .values([
        {
          jobName: "housekeeping",
          status: "success" as const,
          startedAt: at(21),
          finishedAt: at(21),
        },
        ...Array.from({ length: 20 }, (_, index) => ({
          jobName: "housekeeping",
          status: "failure" as const,
          startedAt: at(index + 1),
          finishedAt: at(index + 1),
        })),
      ]);
    const { steps } = await jobs.syncStatus();
    const step = steps.find(({ jobName }) => jobName === "housekeeping");
    expect(step?.runs).toHaveLength(HISTORY_RUNS);
    expect(step?.failingSince?.getTime()).toBeCloseTo(at(20).getTime(), -4);
  });
});

/** One measured folder, as the walk writes it. */
const directory = (
  name: string,
  bytes: number,
  children: import("@/lib/db/schema").StorageNode[] = [],
) => ({
  name,
  bytes,
  kind: "directory" as const,
  children,
});

describe.skipIf(!hasDatabase)("the storage ranking", () => {
  let reclaim: typeof import("@/lib/domain/storage-reclaim");
  let storage: typeof import("@/lib/domain/storage");

  beforeAll(async () => {
    storage = await import("@/lib/domain/storage");
    reclaim = await import("@/lib/domain/storage-reclaim");
  });
  beforeEach(async () => {
    await emptyDatabase();
    await db()
      .insert(schema.storageTreeSnapshots)
      .values({
        totalBytes: 90,
        roots: [
          directory("Media", 90, [
            directory("Films", 60, [
              directory("Dune (2021)", 40),
              directory("Heat (1995)", 20),
            ]),
            directory("Series", 30, [
              directory("Silo (2023)", 30, [directory("Season 01", 30)]),
            ]),
          ]),
        ],
      });
    await db()
      .insert(schema.libraryItems)
      .values([
        {
          ratingKey: "1",
          kind: "movie",
          title: "Dune",
          year: 2021,
          tmdbId: "7",
        },
        {
          ratingKey: "2",
          kind: "show",
          title: "Silo",
          year: 2023,
          tmdbId: "7",
        },
        ...[1, 2, 3].map((episode) => ({
          ratingKey: `e${episode}`,
          kind: "episode" as const,
          title: `Episode ${episode}`,
          grandparentRatingKey: "2",
        })),
      ]);
  });

  it("names whoever asked, for the right kind and only while it stands", async () => {
    const { accounts, media, mediaRequests, requestFollowers } = schema;
    const [first, second] = await db()
      .insert(accounts)
      .values([
        { plexAccountId: "a", username: "Ada" },
        { plexAccountId: "b", username: "Bo" },
      ])
      .returning();
    // A film and a series can carry the same provider id.
    const [film] = await db()
      .insert(media)
      .values({ providerId: "7", mediaType: "movie", title: "Dune" })
      .returning();
    const [live] = await db()
      .insert(mediaRequests)
      .values({ mediaId: film.id, requestedBy: first.id, status: "available" })
      .returning();
    await db()
      .insert(requestFollowers)
      .values([
        { requestId: live.id, accountId: first.id, createdAt: new Date(1) },
        { requestId: live.id, accountId: second.id, createdAt: new Date(2) },
      ]);

    const all = await reclaim.storageTitles({
      order: "heaviest",
      kind: "all",
      limit: 10,
    });
    expect(
      all.titles.map(({ title, known, episodes, requestedBy }) => ({
        title,
        known,
        episodes,
        requestedBy,
      })),
    ).toEqual([
      {
        title: "Dune",
        known: true,
        episodes: null,
        requestedBy: ["Ada", "Bo"],
      },
      { title: "Silo", known: true, episodes: 3, requestedBy: [] },
      { title: "Heat", known: false, episodes: null, requestedBy: [] },
    ]);

    const free = await reclaim.storageTitles({
      order: "unrequested",
      kind: "all",
      limit: 1,
    });
    expect(free).toMatchObject({ total: 2, heaviestBytes: 30 });
    expect(free.titles.map(({ title }) => title)).toEqual(["Silo"]);
  });

  it("takes two deletions made at once off the tree", async () => {
    await Promise.all([
      storage.forgetStorageEntries("Media", ["Films"], ["Dune (2021)"]),
      storage.forgetStorageEntries("Media", ["Series"], ["Silo (2023)"]),
    ]);
    const tree = await storage.storageTree();
    expect(tree?.totalBytes).toBe(20);
    const left = await reclaim.storageTitles({
      order: "heaviest",
      kind: "all",
      limit: 10,
    });
    expect(left.titles.map(({ name }) => name)).toEqual(["Heat (1995)"]);
  });
});

describe.skipIf(!hasDatabase)("the community sections of the dashboard", () => {
  let announcements: typeof import("@/lib/domain/announcements");
  let accounts: typeof import("@/lib/domain/accounts");
  let sites: typeof import("@/lib/domain/search-sites");

  beforeAll(async () => {
    if (!hasDatabase) return;
    announcements = await import("@/lib/domain/announcements");
    accounts = await import("@/lib/domain/accounts");
    sites = await import("@/lib/domain/search-sites");
  });

  beforeEach(async () => {
    await emptyDatabase();
    // Tied to no account, so emptying the others leaves it as it was.
    await db().delete(schema.searchSites);
  });

  const day = (number: number) => new Date(Date.UTC(2026, 0, number));

  async function people(
    rows: (Partial<typeof schema.accounts.$inferInsert> & {
      username: string;
    })[],
  ) {
    return db()
      .insert(schema.accounts)
      .values(
        rows.map((row) => ({ plexAccountId: `test:${row.username}`, ...row })),
      )
      .returning();
  }

  it("counts who had the news open since a note came out", async () => {
    await people([
      { username: "before", newsSeenAt: day(1) },
      { username: "after", newsSeenAt: day(9) },
      { username: "never", newsSeenAt: null },
    ]);
    await db()
      .insert(schema.announcements)
      .values([
        {
          title: "Old",
          content: "x",
          published: true,
          publishedAt: day(1),
        },
        {
          title: "New",
          content: "x",
          published: true,
          publishedAt: day(5),
        },
        { title: "Draft", content: "x", published: false },
      ]);

    const history = await announcements.publishedHistory({
      limit: 10,
      offset: 0,
    });
    expect(history.map(({ title, seenBy }) => [title, seenBy])).toEqual([
      ["New", 1],
      ["Old", 2],
    ]);
    const drafts = await announcements.draftAnnouncements();
    expect(drafts.map(({ title }) => title)).toEqual(["Draft"]);
  });

  it("rewrites the question of a draft, and never of a note that was out", async () => {
    const { id } = await announcements.createAnnouncement({
      title: "A note",
      content: "x",
      category: "information",
      published: false,
      poll: { question: "Which?", options: ["A", "B"] },
    });
    const asked = async () =>
      (await announcements.announcementToEdit(id))?.poll ?? null;

    await announcements.updateAnnouncement(id, {
      poll: { question: "Which one?", options: ["A", "C", "D"] },
    });
    expect(await asked()).toMatchObject({ question: "Which one?" });
    expect((await asked())?.options.map(({ label }) => label)).toEqual([
      "A",
      "C",
      "D",
    ]);

    await announcements.updateAnnouncement(id, { published: true });
    await announcements.updateAnnouncement(id, { published: false });
    await expect(
      announcements.updateAnnouncement(id, { poll: null }),
    ).rejects.toMatchObject({ messageKey: "error.badRequest" });
    expect(await asked()).toMatchObject({ question: "Which one?" });
  });

  it("finds somebody by name or note, the team apart", async () => {
    await people([
      { username: "Zoe", role: "admin", lastSeenAt: day(1) },
      { username: "Ada", role: "assistant", lastSeenAt: day(9) },
      { username: "Bo", lastSeenAt: day(3), staffNote: "Cousin, 100%" },
      { username: "Cy", lastSeenAt: day(4) },
    ]);
    const names = async (group: "team" | "members", search?: string) =>
      (await accounts.listAccounts(group, search)).map(
        ({ username }) => username,
      );

    expect(await names("team")).toEqual(["Zoe", "Ada"]);
    expect(await names("members")).toEqual(["Cy", "Bo"]);
    expect(await names("members", "cousin")).toEqual(["Bo"]);
    // A percent sign is one, not a wildcard.
    expect(await names("members", "%")).toEqual(["Bo"]);
    expect(await accounts.countDirectory("members", "cy")).toBe(1);
  });

  it("counts what is in flight and says where it stands", async () => {
    const [ada, bo] = await people([{ username: "Ada" }, { username: "Bo" }]);
    const titles = await db()
      .insert(schema.media)
      .values(
        ["1", "2", "3"].map((providerId) => ({
          providerId,
          mediaType: "movie" as const,
          title: providerId,
        })),
      )
      .returning();
    const opened = await db()
      .insert(schema.mediaRequests)
      .values([
        { mediaId: titles[0].id, requestedBy: ada.id, status: "accepted" },
        { mediaId: titles[1].id, requestedBy: ada.id, status: "available" },
        { mediaId: titles[2].id, requestedBy: bo.id, status: "rejected" },
      ])
      .returning();
    await db()
      .insert(schema.requestFollowers)
      .values(
        opened.map(({ id, requestedBy }) => ({
          requestId: id,
          accountId: requestedBy!,
        })),
      );

    const inFlight = await accounts.requestsInFlight([ada.id, bo.id]);
    expect(inFlight.get(ada.id)).toEqual({ count: 1, stage: "doing" });
    expect(inFlight.has(bo.id)).toBe(false);
  });

  it("adds a site last and keeps the order it is given", async () => {
    const add = (name: string) =>
      sites.createSearchSite({
        name,
        url: "https://site.tld/search",
        queryParam: "q",
        params: [],
        enabled: true,
      });
    for (const name of ["A", "B", "C"]) await add(name);
    const [a, b, c] = await sites.listSearchSites();
    expect([a.name, b.name, c.name]).toEqual(["A", "B", "C"]);

    await sites.reorderSearchSites([c.id, a.id, b.id]);
    await add("D");
    expect((await sites.listSearchSites()).map(({ name }) => name)).toEqual([
      "C",
      "A",
      "B",
      "D",
    ]);
  });
});

describe.skipIf(!hasDatabase)("the look back at a month", () => {
  beforeEach(emptyDatabase);

  const NOW = new Date(2027, 0, 1, 10, 30);
  const IN_DECEMBER = new Date(2026, 11, 12);

  async function december(arrivals: number, viewers: number) {
    const people = await db()
      .insert(schema.accounts)
      .values(
        [1, 2, 3, 4].map((id) => ({
          plexAccountId: String(id),
          username: `member ${id}`,
        })),
      )
      .returning();
    const films = Array.from({ length: arrivals }, (_, index) => ({
      ratingKey: `film:${index}`,
      kind: "movie" as const,
      title: `Film ${index}`,
      tmdbId: String(100 + index),
      posterPath: `/${index}.jpg`,
      addedAt: IN_DECEMBER,
    }));
    await db().insert(schema.libraryItems).values(films);
    await db()
      .insert(schema.libraryArrivals)
      .values(
        films.map(({ ratingKey, kind, addedAt }) => ({
          ratingKey,
          kind,
          addedAt,
        })),
      );

    const { plexLibrary } = await import("@/lib/providers/plex");
    const { tmdbProvider } = await import("@/lib/providers/tmdb");
    const membership = await import("@/lib/domain/membership");
    vi.spyOn(membership, "serverMembersOrNull").mockResolvedValue(null);
    vi.spyOn(plexLibrary, "watchHistory").mockImplementation(
      async ({ plexAccountId }) =>
        Number(plexAccountId) <= viewers
          ? [{ ratingKey: "film:2", grandparentRatingKey: null, kind: "movie" }]
          : [],
    );
    vi.spyOn(tmdbProvider, "details").mockRejectedValue(new Error("away"));
    vi.spyOn(tmdbProvider, "trailer").mockResolvedValue("abcdefghijk");
    return people;
  }

  it("goes out once, with its question, and tells everyone once", async () => {
    const [reader] = await december(5, 3);
    const { publishDueRecap, recapOf } = await import("@/lib/domain/recap");
    try {
      expect(await publishDueRecap(NOW)).toBe(1);
      expect(await publishDueRecap(NOW)).toBe(0);

      const recap = await recapOf("2026-12", reader.id);
      expect(recap?.figures).toMatchObject({
        arrivals: 5,
        together: { title: "Film 2", viewers: 3, trailer: "abcdefghijk" },
      });
      expect(recap?.poll?.options[0].label).toBe("Film 2");
      expect(await db().select().from(schema.notifications)).toHaveLength(4);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("is not written again once the staff deleted it", async () => {
    const [reader] = await december(5, 0);
    const { publishDueRecap, recapOf } = await import("@/lib/domain/recap");
    const { deleteAnnouncement } = await import("@/lib/domain/announcements");
    try {
      await publishDueRecap(NOW);
      const recap = await recapOf("2026-12", reader.id);
      await deleteAnnouncement(recap!.announcementId);
      expect(await recapOf("2026-12", reader.id)).toBeNull();
      expect(await publishDueRecap(NOW)).toBe(0);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("never points at two people", async () => {
    const [reader] = await december(5, 2);
    const { publishDueRecap, recapOf } = await import("@/lib/domain/recap");
    try {
      await publishDueRecap(NOW);
      expect(
        (await recapOf("2026-12", reader.id))?.figures.together,
      ).toBeNull();
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("leaves horror out, the most watched one included", async () => {
    const [reader] = await december(6, 3);
    await db()
      .update(schema.libraryItems)
      .set({ genreIds: [27], voteAverage: 4, voteCount: 200 })
      .where(eq(schema.libraryItems.ratingKey, "film:2"));
    const { publishDueRecap, recapOf } = await import("@/lib/domain/recap");
    try {
      await publishDueRecap(NOW);
      const recap = await recapOf("2026-12", reader.id);
      expect(recap?.figures.together).toBeNull();
      expect(recap?.figures.titles).toHaveLength(5);
      const told = JSON.stringify([recap?.figures, recap?.poll]);
      expect(told).not.toContain("Film 2");
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("says nothing of a quiet month", async () => {
    await december(3, 3);
    const { publishDueRecap } = await import("@/lib/domain/recap");
    try {
      expect(await publishDueRecap(NOW)).toBe(0);
      expect(await db().select().from(schema.announcements)).toHaveLength(0);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("leaves the staff's own question open", async () => {
    const [reader] = await december(5, 0);
    const { publishDueRecap, recapOf } = await import("@/lib/domain/recap");
    const { createAnnouncement } = await import("@/lib/domain/announcements");
    const { activePoll } = await import("@/lib/domain/polls");
    try {
      await createAnnouncement({
        title: "A question",
        content: "From the staff",
        category: "information",
        published: true,
        poll: { question: "Which one?", options: ["One", "Two"] },
      });
      await publishDueRecap(NOW);
      expect((await activePoll())?.question).toBe("Which one?");
      expect((await recapOf("2026-12", reader.id))?.poll).toBeNull();
    } finally {
      vi.restoreAllMocks();
    }
  });
});

/**
 * A column sorts the whole list, not the page on screen. The request queue is
 * merged from two tables afterwards, so the database has to order titles to the
 * letter as `compareQueueRows` does.
 */
describe.skipIf(!hasDatabase)("sorting an administration list", () => {
  beforeEach(emptyDatabase);

  it("reads both sides of the queue by title as the merge does", async () => {
    const { compareQueueRows } = await import("@/lib/queue");
    const titles = ["zorro", "Élite", "Dune", "Ça", "étoile", "3 %", "L'Été"];
    for (const [index, title] of titles.entries()) {
      const [media] = await db()
        .insert(schema.media)
        .values({ providerId: String(index), mediaType: "tv", title })
        .returning();
      await db().insert(schema.mediaRequests).values({ mediaId: media.id });
      await db()
        .insert(schema.reports)
        .values({ mediaId: media.id, reason: "missing_season" });
    }

    for (const order of ["title", "title-desc"] as const) {
      const lists = [
        await requests.listRequests(undefined, undefined, order),
        await reportDomain.listReports(undefined, undefined, "ask", order),
      ];
      for (const rows of lists) {
        const read = rows.map(({ media }) => media.title);
        expect(read).toHaveLength(titles.length);
        expect(read).toEqual(
          [...rows]
            .sort(compareQueueRows(order))
            .map(({ media }) => media.title),
        );
      }
    }
  });

  it("reads the directory by any of its columns, across pages", async () => {
    const { listAccounts } = await import("@/lib/domain/accounts");
    const people = [
      { username: "Zoé", staffNote: "Cousin", day: 1 },
      { username: "élodie", staffNote: null, day: 3 },
      { username: "Bob", staffNote: "Ami", day: 2 },
    ];
    const ids: string[] = [];
    for (const { day, ...person } of people) {
      const at = new Date(Date.UTC(2026, 0, day));
      const [row] = await db()
        .insert(schema.accounts)
        .values({
          ...person,
          plexAccountId: `test:${person.username}`,
          createdAt: at,
          lastSeenAt: new Date(Date.UTC(2026, 1, 10 - day)),
        })
        .returning();
      ids.push(row.id);
    }
    const [media] = await db()
      .insert(schema.media)
      .values({ providerId: "1", mediaType: "movie", title: "Dune" })
      .returning();
    const [request] = await db()
      .insert(schema.mediaRequests)
      .values({ mediaId: media.id })
      .returning();
    await db()
      .insert(schema.requestFollowers)
      .values({ requestId: request.id, accountId: ids[1] });

    const read = async (
      column: "name" | "who" | "seen" | "requests" | "since",
      descending: boolean,
    ) => {
      const names: string[] = [];
      for (let offset = 0; offset < people.length; offset++)
        for (const { username } of await listAccounts(
          "members",
          "",
          { limit: 1, offset },
          { column, descending },
        ))
          names.push(username);
      return names;
    };
    expect(await read("name", false)).toEqual(["Bob", "élodie", "Zoé"]);
    expect(await read("name", true)).toEqual(["Zoé", "élodie", "Bob"]);
    // Whoever has no note is last from either end.
    expect(await read("who", false)).toEqual(["Bob", "Zoé", "élodie"]);
    expect(await read("who", true)).toEqual(["Zoé", "Bob", "élodie"]);
    expect(await read("seen", true)).toEqual(["Zoé", "Bob", "élodie"]);
    expect(await read("since", false)).toEqual(["Zoé", "Bob", "élodie"]);
    expect((await read("requests", true))[0]).toBe("élodie");
  });
});
