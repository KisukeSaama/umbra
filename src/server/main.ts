import { readFile } from "node:fs/promises";
import path from "node:path";

import { serveStatic } from "@hono/bun";

import { migrateOnStart } from "@/lib/db/boot";
import { createWeb } from "@/server/web";

/**
 * The part of Bun's own server this file uses. Declared here rather than through
 * `@types/bun`, whose globals would replace the DOM's `fetch` and streams for the
 * whole project, client included.
 */
declare const Bun: {
  serve(options: {
    fetch: (request: Request) => Response | Promise<Response>;
    port: number;
    hostname: string;
    idleTimeout: number;
  }): { hostname: string; port: number; stop(): Promise<void> };
};

/** The process that runs in production: `bun dist/server/main.js`. */
const CLIENT = "dist/client";
const template = await readFile(path.join(CLIENT, "index.html"), "utf8");

await migrateOnStart();

const web = createWeb({
  template: async () => template,
  // Written beside each file by the build, so nothing is compressed twice.
  assets: serveStatic({ root: CLIENT, precompressed: true }),
});

const server = Bun.serve({
  fetch: web.fetch,
  port: Number(process.env.PORT) || 3000,
  hostname: process.env.HOST || "0.0.0.0",
  // Bun drops a connection idle for 10 s by default. The bell's stream only
  // speaks every 25 s (HEARTBEAT_MS), so the server waits longer than that.
  idleTimeout: 60,
});
console.log(`[umbra] listening on ${server.hostname}:${server.port}`);

/** Lets what is being answered finish, and drops the streams that never do. */
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, () => {
    void server.stop().then(() => process.exit(0));
    setTimeout(() => process.exit(0), 5_000).unref();
  });
