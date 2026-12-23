import "server-only";

import type { Handler } from "hono";

import { currentAccount } from "@/lib/auth/session";
import { firstPaintScript } from "@/lib/first-paint";
import { createTranslator } from "@/lib/i18n";
import { rememberReads, withRequest } from "@/lib/request-context";
import { barColor } from "@/lib/sun";
import { shell } from "@/server/pages/shell";

/** Development needs `eval` and a socket: the page is patched as it is edited. */
const isDevelopment = process.env.NODE_ENV !== "production";

/**
 * The Content Security Policy, with a nonce made for one request: a static
 * header could not name one, so it would have to allow every inline script,
 * the one thing a policy is there to refuse.
 */
function policy(nonce: string) {
  return [
    "default-src 'self'",
    /*
     * `strict-dynamic` is what makes the nonce worth having: it drops the
     * host allow-list in favour of "only what carries this nonce, and what
     * that then loads", so a script injected into the page has nothing to
     * inherit.
     */
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    /*
     * Styles keep `unsafe-inline`, and it is not an oversight: a nonce cannot
     * be put on a `style` attribute, and the interface positions a treemap
     * tile, a poster frame and a progress bar with one. Refusing those would
     * mean refusing the layout itself.
     */
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://image.tmdb.org",
    "font-src 'self'",
    `connect-src 'self'${isDevelopment ? " ws:" : ""}`,
    /*
     * A note can set one page inside itself (ADR 0018), and the staff choose
     * which, so the frame is open to any https host. What such a frame can do
     * to this page is bounded by its own `sandbox`, not by this line.
     */
    "frame-src https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDevelopment ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/**
 * Addresses that moved, kept for the bookmarks and the old notes that point at
 * them. A bookmarked search is carried across: the discover page opens the
 * palette on it.
 */
const MOVED: Record<string, (search: URLSearchParams) => string> = {
  "/polls": () => "/news",
  "/request": (search) => {
    const q = search.get("q");
    return q ? `/discover?q=${encodeURIComponent(q)}` : "/discover";
  },
  "/admin/funding": () => "/admin/announcements",
  "/admin/jobs": () => "/admin/sync",
  "/admin/polls": () => "/admin/announcements",
};

/** Every address there is a page behind; `src/client/router.tsx` draws them. */
const KNOWN = [
  /^\/(activity|discover|news|sign-in)?$/,
  /^\/news\/[^/]+$/,
  /^\/person\/\d+$/,
  /^\/title\/(movie|tv)\/\d+$/,
  /^\/admin(\/(accounts|announcements|reports|requests|search-sites|series|storage|sync))?$/,
];

/**
 * The document every page is drawn in.
 *
 * It carries what has to be right before anything is drawn (the language, the
 * daylight, the size of the text) and what the frame around the page needs, so
 * the first screen costs no extra round trip.
 *
 * The door is here as well as on every read: somebody without a session is sent
 * to the sign-in screen rather than handed an interface that can load nothing.
 */
export function document(template: (url: string) => Promise<string>): Handler {
  return async (c) => {
    let answer!: Response;
    await withRequest(c.req.raw.headers, async () => {
      rememberReads();
      const url = new URL(c.req.url);
      const path = url.pathname.replace(/(.)\/+$/, "$1");
      const account = await currentAccount();
      const target = redirection(path, url.searchParams, account?.role);
      if (target) {
        answer = c.redirect(target, 307);
        return;
      }

      const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
      const boot = await shell();
      const t = createTranslator(boot.locale, boot.serverName);
      const origin = process.env.APP_URL ?? url.origin;
      const values: Record<string, string> = {
        nonce,
        lang: boot.locale,
        description: escapeHtml(t("meta.description")),
        "theme-color": barColor(boot.daylight.night),
        origin: escapeHtml(origin.replace(/\/$/, "")),
        first: firstPaintScript(boot.daylight),
        boot: inlineJson(boot),
      };
      const html = (await template(c.req.url)).replace(
        /%umbra:([\w-]+)%/g,
        (_, name: string) => values[name] ?? "",
      );
      c.header("Content-Security-Policy", policy(nonce));
      // It names an account and a nonce: nobody else's, and never twice.
      c.header("Cache-Control", "private, no-store");
      answer = await c.html(
        html,
        KNOWN.some((one) => one.test(path)) ? 200 : 404,
      );
    });
    return answer;
  };
}

function redirection(
  path: string,
  search: URLSearchParams,
  role: "member" | "assistant" | "admin" | undefined,
): string | null {
  if (path === "/sign-in") return role ? "/" : null;
  if (!role) return "/sign-in";
  if (/^\/admin(\/|$)/.test(path) && role === "member") return "/";
  return MOVED[path]?.(search) ?? null;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (one) => `&#${one.charCodeAt(0)};`);

/** JSON that cannot close the element it sits in. */
const inlineJson = (value: unknown) =>
  JSON.stringify(value).replace(/</g, "\\u003c");
