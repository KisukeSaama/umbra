import { readFile } from "node:fs/promises";
import path from "node:path";

import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";

import { migrateOnStart } from "@/lib/db/boot";
import { createWeb } from "@/server/web";

/** The process that runs in production: `node dist/server/main.js`. */
const CLIENT = "dist/client";
const template = await readFile(path.join(CLIENT, "index.html"), "utf8");

await migrateOnStart();

const web = createWeb({
  template: async () => template,
  // Written beside each file by the build, so nothing is compressed twice.
  assets: serveStatic({ root: CLIENT, precompressed: true }),
});

const server = serve(
  {
    fetch: web.fetch,
    port: Number(process.env.PORT) || 3000,
    hostname: process.env.HOST || "0.0.0.0",
  },
  ({ address, port }) => console.log(`[umbra] listening on ${address}:${port}`),
);

/** Lets what is being answered finish, and drops the streams that never do. */
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5_000).unref();
  });
