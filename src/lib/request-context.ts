import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

import { parse, serialize, type CookieOptions } from "hono/utils/cookie";

/**
 * The request being answered, for the few modules that need its cookies or its
 * headers without having it passed down: the session and the language.
 *
 * The API opens a context around every call (`src/server/app.ts`). A page is
 * still drawn by Next, which keeps its own, so a read made outside the API
 * falls back on it. That fallback is the only thing here that knows Next, and
 * it goes away with the last server-rendered page.
 */
type RequestContext = { headers: Headers; setCookies: string[] };

const storage = new AsyncLocalStorage<RequestContext>();

/**
 * Runs `answer` with `headers` as the current request, and hands back the
 * `Set-Cookie` lines written on the way. The caller puts them on the response:
 * handlers build their own, and only the outermost layer sees the final one.
 */
export async function withRequest(
  headers: Headers,
  answer: () => Promise<void>,
): Promise<string[]> {
  const context: RequestContext = { headers, setCookies: [] };
  await storage.run(context, answer);
  return context.setCookies;
}

export async function readHeader(name: string): Promise<string | null> {
  const context = storage.getStore();
  if (context) return context.headers.get(name);
  const { headers } = await import("next/headers");
  return (await headers()).get(name);
}

export async function readCookie(name: string): Promise<string | undefined> {
  const context = storage.getStore();
  if (context) return parse(context.headers.get("cookie") ?? "", name)[name];
  const { cookies } = await import("next/headers");
  return (await cookies()).get(name)?.value;
}

/** Only an API call can write one: a page has already begun its response. */
export function writeCookie(
  name: string,
  value: string,
  options: CookieOptions,
) {
  const context = storage.getStore();
  if (!context) throw new Error("A cookie can only be set by an API route.");
  context.setCookies.push(serialize(name, value, options));
}
