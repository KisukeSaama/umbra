import "server-only";

import { Hono, type MiddlewareHandler } from "hono";
import { compress } from "hono/compress";

import { app } from "@/server/app";
import { document } from "@/server/document";

/** Said by every answer, whatever it is. */
const HEADERS = {
  // Belt and braces with robots.txt: a private hub must not end up in an
  // index, whatever crawls it.
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  // Nothing here uses a sensor, a camera or a payment API.
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  /*
   * A window this one opened cannot reach back into it, and nothing else may
   * read what this origin serves. Umbra opens one outward link, to the page a
   * fundraiser actually lives on, and that page has no business holding a
   * handle on this one.
   */
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  // Traefik sets this in production too; the header is harmless over plain
  // HTTP and keeps the policy with the application.
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
};

/** Names carry the digest of the file, so what they serve never changes. */
const HASHED = /^\/assets\//;
/** The files at the root, which keep their name when they change. */
const NAMED = /^\/[\w-]+\.(png|txt)$/;

/**
 * Everything Umbra answers: the REST surface, the files of the build, and the
 * one document every page is drawn in.
 */
export function createWeb({
  template,
  assets,
}: {
  /** `index.html`, as the build or the development server left it. */
  template: (url: string) => Promise<string>;
  /** Serves the build. The development server does it itself. */
  assets?: MiddlewareHandler;
}) {
  const web = new Hono();

  web.use(async (c, next) => {
    await next();
    for (const [name, value] of Object.entries(HEADERS))
      c.res.headers.set(name, value);
  });

  // The page reads are text and can be long; the streams must not be held back.
  web.use("/api/pages/*", compress());
  web.route("/", app);

  if (assets)
    web.use(async (c, next) => {
      const hashed = HASHED.test(c.req.path);
      if (!hashed && !NAMED.test(c.req.path)) return next();
      const answer = (await assets(c, async () => {})) ?? c.notFound();
      const file = await answer;
      if (file.ok)
        file.headers.set(
          "Cache-Control",
          hashed
            ? "public, max-age=31536000, immutable"
            : "public, max-age=3600",
        );
      return file;
    });

  web.get("*", compress(), document(template));
  return web;
}
