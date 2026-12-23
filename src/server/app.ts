import "server-only";

import { Hono } from "hono";

import { errorResponse } from "@/lib/api";
import { isCrossSiteMutation } from "@/lib/csrf";
import { BadRequestError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { withRequest } from "@/lib/request-context";
import { answerRead, readNames } from "@/server/pages";
import * as account from "@/server/routes/admin/accounts/by-id";
import * as accountNote from "@/server/routes/admin/accounts/by-id-note";
import * as adminAnnouncements from "@/server/routes/admin/announcements";
import * as adminAnnouncement from "@/server/routes/admin/announcements/by-id";
import * as episodeTask from "@/server/routes/admin/episodes/tasks/by-id";
import * as jobRun from "@/server/routes/admin/jobs/run";
import * as adminPoll from "@/server/routes/admin/polls/by-id";
import * as adminReport from "@/server/routes/admin/reports/by-id";
import * as adminRequests from "@/server/routes/admin/requests";
import * as adminRequest from "@/server/routes/admin/requests/by-id";
import * as searchSites from "@/server/routes/admin/search-sites";
import * as searchSite from "@/server/routes/admin/search-sites/by-id";
import * as searchSiteOrder from "@/server/routes/admin/search-sites/order";
import * as adminSeries from "@/server/routes/admin/series";
import * as adminOneSeries from "@/server/routes/admin/series/by-id";
import * as storageFiles from "@/server/routes/admin/storage/files";
import * as storageStream from "@/server/routes/admin/storage/files/stream";
import * as storageWeigh from "@/server/routes/admin/storage/files/weigh";
import * as storageScan from "@/server/routes/admin/storage/scan";
import * as storageTitles from "@/server/routes/admin/storage/titles";
import * as adminUploads from "@/server/routes/admin/uploads";
import * as reaction from "@/server/routes/announcements/by-id-reaction";
import * as devLogin from "@/server/routes/auth/dev-login";
import * as logout from "@/server/routes/auth/logout";
import * as me from "@/server/routes/auth/me";
import * as plexClaim from "@/server/routes/auth/plex/claim";
import * as plexPin from "@/server/routes/auth/plex/pin";
import * as cronSync from "@/server/routes/cron/sync";
import * as picks from "@/server/routes/discover/picks";
import * as health from "@/server/routes/health";
import * as librarySearch from "@/server/routes/library/search";
import * as locale from "@/server/routes/locale";
import * as newsSeen from "@/server/routes/news/seen";
import * as notifications from "@/server/routes/notifications";
import * as notificationStream from "@/server/routes/notifications/stream";
import * as pollVote from "@/server/routes/polls/by-id-vote";
import * as reports from "@/server/routes/reports";
import * as report from "@/server/routes/reports/by-id";
import * as requests from "@/server/routes/requests";
import * as request from "@/server/routes/requests/by-id";
import * as search from "@/server/routes/search";
import * as seriesEpisodes from "@/server/routes/series/episodes";
import * as upload from "@/server/routes/uploads/by-name";

/**
 * The REST surface.
 *
 * Handlers take a standard `Request` and answer a standard `Response`, so this
 * file is all that knows a router is involved, and a whole call can be made in
 * a test with `app.request()`.
 */
export const app = new Hono().basePath("/api");

/**
 * An answer here is data, never a document to run anything in. The document
 * carries the full policy, with its nonce: see `src/server/document.ts`.
 */
const API_POLICY =
  "default-src 'self'; script-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";

app.use(async (c, next) => {
  const cookies = await withRequest(c.req.raw.headers, next);
  c.res.headers.set("Content-Security-Policy", API_POLICY);
  // An answer depends on who asks, unless a handler said otherwise: no cache
  // on the way, Cloudflare's or a browser's, may hand it to somebody else.
  if (!c.res.headers.has("Cache-Control"))
    c.res.headers.set("Cache-Control", "private, no-store");
  for (const cookie of cookies) c.res.headers.append("Set-Cookie", cookie);
});

/** Before any handler, on every path and with no exception of any kind. */
app.use(async (c, next) => {
  if (isCrossSiteMutation(c.req.method, c.req.raw.headers))
    return errorResponse(new ForbiddenError());
  await next();
});

/**
 * Postgres holds no NUL in a text, so one in an address is nobody's search: it
 * came back as a fault of the server, and filled the logs for whoever sent it.
 */
app.use(async (c, next) => {
  if (c.req.url.includes("%00")) return errorResponse(new BadRequestError());
  await next();
});

app.notFound(() => errorResponse(new NotFoundError()));
app.onError((error) => errorResponse(error));

/** What the pages are drawn from. */
for (const name of readNames)
  app.get(`/pages/${name}`, (c) => answerRead(name, c.req.raw));

app.get("/health", () => health.GET());
app.post("/cron/sync", (c) => cronSync.POST(c.req.raw));

app.get("/auth/me", () => me.GET());
app.post("/auth/logout", () => logout.POST());
app.post("/auth/dev-login", (c) => devLogin.POST(c.req.raw));
app.post("/auth/plex/pin", (c) => plexPin.POST(c.req.raw));
app.post("/auth/plex/claim", (c) => plexClaim.POST(c.req.raw));
app.post("/locale", (c) => locale.POST(c.req.raw));

app.get("/search", (c) => search.GET(c.req.raw));
app.get("/library/search", (c) => librarySearch.GET(c.req.raw));
app.get("/discover/picks", (c) => picks.GET(c.req.raw));
app.get("/series/episodes", (c) => seriesEpisodes.GET(c.req.raw));

app.post("/requests", (c) => requests.POST(c.req.raw));
app.delete("/requests/:id", (c) => request.DELETE(c.req.raw, c.req.param()));
app.post("/reports", (c) => reports.POST(c.req.raw));
app.delete("/reports/:id", (c) => report.DELETE(c.req.raw, c.req.param()));

app.post("/news/seen", (c) => newsSeen.POST(c.req.raw));
app.put("/announcements/:id/reaction", (c) =>
  reaction.PUT(c.req.raw, c.req.param()),
);
app.post("/polls/:id/vote", (c) => pollVote.POST(c.req.raw, c.req.param()));
app.get("/uploads/:name", (c) => upload.GET(c.req.raw, c.req.param()));
app.get("/notifications", () => notifications.GET());
app.post("/notifications", (c) => notifications.POST(c.req.raw));
app.get("/notifications/stream", (c) => notificationStream.GET(c.req.raw));

app.patch("/admin/accounts/:id", (c) =>
  account.PATCH(c.req.raw, c.req.param()),
);
app.patch("/admin/accounts/:id/note", (c) =>
  accountNote.PATCH(c.req.raw, c.req.param()),
);
app.post("/admin/announcements", (c) => adminAnnouncements.POST(c.req.raw));
app.patch("/admin/announcements/:id", (c) =>
  adminAnnouncement.PATCH(c.req.raw, c.req.param()),
);
app.delete("/admin/announcements/:id", (c) =>
  adminAnnouncement.DELETE(c.req.raw, c.req.param()),
);
app.post("/admin/uploads", (c) => adminUploads.POST(c.req.raw));
app.patch("/admin/polls/:id", (c) => adminPoll.PATCH(c.req.raw, c.req.param()));
app.delete("/admin/polls/:id", (c) =>
  adminPoll.DELETE(c.req.raw, c.req.param()),
);
app.patch("/admin/requests", (c) => adminRequests.PATCH(c.req.raw));
app.patch("/admin/requests/:id", (c) =>
  adminRequest.PATCH(c.req.raw, c.req.param()),
);
app.patch("/admin/reports/:id", (c) =>
  adminReport.PATCH(c.req.raw, c.req.param()),
);
app.post("/admin/series", (c) => adminSeries.POST(c.req.raw));
app.patch("/admin/series/:id", (c) =>
  adminOneSeries.PATCH(c.req.raw, c.req.param()),
);
app.delete("/admin/series/:id", (c) =>
  adminOneSeries.DELETE(c.req.raw, c.req.param()),
);
app.patch("/admin/episodes/tasks/:id", (c) =>
  episodeTask.PATCH(c.req.raw, c.req.param()),
);
app.post("/admin/search-sites", (c) => searchSites.POST(c.req.raw));
app.put("/admin/search-sites/order", (c) => searchSiteOrder.PUT(c.req.raw));
app.patch("/admin/search-sites/:id", (c) =>
  searchSite.PATCH(c.req.raw, c.req.param()),
);
app.delete("/admin/search-sites/:id", (c) =>
  searchSite.DELETE(c.req.raw, c.req.param()),
);
app.post("/admin/jobs/run", (c) => jobRun.POST(c.req.raw));
app.get("/admin/storage/files", (c) => storageFiles.GET(c.req.raw));
app.delete("/admin/storage/files", (c) => storageFiles.DELETE(c.req.raw));
app.get("/admin/storage/files/stream", (c) => storageStream.GET(c.req.raw));
app.post("/admin/storage/files/weigh", (c) => storageWeigh.POST(c.req.raw));
app.get("/admin/storage/scan", () => storageScan.GET());
app.post("/admin/storage/scan", () => storageScan.POST());
app.get("/admin/storage/titles", (c) => storageTitles.GET(c.req.raw));
