import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

import { parse, serialize, type CookieOptions } from "hono/utils/cookie";

/**
 * The request being answered, for the few modules that need its cookies or its
 * headers without having it passed down: the session and the language.
 *
 * Opened around every call by `src/server/app.ts` and around every document by
 * `src/server/document.ts`.
 */
type RequestContext = {
  headers: Headers;
  setCookies: string[];
  /** What `cache` has kept, once `rememberReads` asked for it. */
  memo: Map<unknown, Memo> | null;
};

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
  const context: RequestContext = { headers, setCookies: [], memo: null };
  await storage.run(context, answer);
  return context.setCookies;
}

export function readHeader(name: string): string | null {
  return storage.getStore()?.headers.get(name) ?? null;
}

export function readCookie(name: string): string | undefined {
  return parse(readHeader("cookie") ?? "", name)[name];
}

export function writeCookie(
  name: string,
  value: string,
  options: CookieOptions,
) {
  const context = storage.getStore();
  if (!context) throw new Error("A cookie can only be set by a request.");
  context.setCookies.push(serialize(name, value, options));
}

/**
 * Makes `cache` keep its answers until the end of this request.
 *
 * Asked for by the page reads and by nothing else. A write must read what it
 * has just changed, and the scheduled sync is one request that lasts minutes:
 * remembering there would have it work on what it read at the start.
 */
export function rememberReads() {
  const context = storage.getStore();
  if (context) context.memo ??= new Map();
}

type Memo = { value?: unknown; next: Map<unknown, Memo> };

/**
 * One answer per request for the same arguments, compared by identity, so the
 * parts of a page can each ask for what they need without asking twice.
 */
export function cache<Args extends unknown[], Result>(
  read: (...args: Args) => Result,
): (...args: Args) => Result {
  return (...args) => {
    const memo = storage.getStore()?.memo;
    if (!memo) return read(...args);
    let node = memo.get(read);
    if (!node) memo.set(read, (node = { next: new Map() }));
    // The length is part of the key: a default is not an argument given.
    for (const key of [args.length, ...args]) {
      let next = node.next.get(key);
      if (!next) node.next.set(key, (next = { next: new Map() }));
      node = next;
    }
    if (!("value" in node)) node.value = read(...args);
    return node.value as Result;
  };
}
