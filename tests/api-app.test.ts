import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetRateLimits } from "@/lib/rate-limit";
import { app } from "@/server/app";

const ID = "2f1c1b9e-6c53-4c37-9d0e-0c8f6f3f9a11";

/** Every route that must not answer somebody without a session. */
const PRIVATE = app.routes.filter(
  ({ method, path }) =>
    method !== "ALL" &&
    ![
      "/api/health",
      "/api/cron/sync",
      "/api/locale",
      "/api/pages/shell",
    ].includes(path) &&
    !path.startsWith("/api/auth/"),
);

describe("the REST surface", () => {
  beforeEach(() => {
    resetRateLimits();
    // Enough for the configuration to parse; nothing here opens a connection.
    vi.stubEnv("DATABASE_URL", "postgres://nobody@localhost:1/none");
    vi.stubEnv("JANUS_URL", "https://janus.test");
    vi.stubEnv("JANUS_APPLICATION_ID", ID);
    vi.stubEnv("JANUS_API_KEY", "test");
  });

  it("lists its private routes", () => {
    expect(PRIVATE.length).toBeGreaterThan(40);
  });

  it.each(PRIVATE.map(({ method, path }) => [method, path]))(
    "%s %s needs a session",
    async (method, path) => {
      const response = await app.request(path.replace(/:\w+/, ID), { method });
      expect(response.status).toBe(401);
    },
  );

  it.each(["/api/requests", "/api/admin/uploads", "/api/auth/logout"])(
    "refuses a cross-site mutation of %s before its handler",
    async (path) => {
      const response = await app.request(path, {
        method: "POST",
        headers: { "sec-fetch-site": "cross-site" },
      });
      expect(response.status).toBe(403);
      expect(response.headers.get("set-cookie")).toBeNull();
    },
  );

  it("refuses a NUL character, in an address or in a body", async () => {
    const search = await app.request("/api/library/search?q=%00a");
    expect(search.status).toBe(400);
    const body = await app.request("/api/locale", {
      method: "POST",
      body: '{"locale":"\\u0000"}',
    });
    expect(body.status).toBe(400);
  });

  it("lets no cache keep an answer", async () => {
    const response = await app.request("/api/auth/me");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("answers an unknown path with a stable code", async () => {
    const response = await app.request("/api/nowhere");
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      messageKey: "error.notFound",
    });
  });

  it("reads and writes cookies through the request", async () => {
    const picked = await app.request("/api/locale", {
      method: "POST",
      body: JSON.stringify({ locale: "fr" }),
    });
    expect(picked.status).toBe(200);
    expect(picked.headers.get("set-cookie")).toMatch(/=fr;.*Path=\//);

    const out = await app.request("/api/auth/logout", { method: "POST" });
    expect(out.headers.get("set-cookie")).toMatch(
      /^umbra_session=;.*Max-Age=0.*HttpOnly/,
    );
  });
});
