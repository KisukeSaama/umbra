import { app } from "@/server/app";

/**
 * Next hands the whole REST surface to Hono. Nothing is decided here: the
 * routes, the cross-site check and the errors all live in `src/server`.
 */
const handle = (request: Request) => app.fetch(request);

export {
  handle as DELETE,
  handle as GET,
  handle as HEAD,
  handle as OPTIONS,
  handle as PATCH,
  handle as POST,
  handle as PUT,
};

export const dynamic = "force-dynamic";
