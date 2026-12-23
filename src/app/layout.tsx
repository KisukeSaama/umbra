import type { Metadata, Viewport } from "next";
import {
  Instrument_Sans,
  Instrument_Serif,
  JetBrains_Mono,
} from "next/font/google";
import { headers } from "next/headers";
import { cache } from "react";

import "./globals.css";

import { DaylightFollower, DaylightScript } from "@/components/daylight";
import { TextSizeScript } from "@/components/text-size";
import { Toaster } from "@/components/ui/sonner";
import { LocaleProvider } from "@/lib/i18n/client";
import { getLocale, getTranslator, serverName } from "@/lib/i18n/server";
import { barColor, daylight } from "@/lib/sun";
import { sunPlace } from "@/lib/sun-place";

/**
 * Type pairing: a serif with a voice for the name a page opens on and nothing
 * under it, the grotesque drawn to go with it for every other heading and everything that has to be
 * read, and a mono kept for codes and job names.
 */
const display = Instrument_Serif({
  variable: "--font-display",
  weight: "400",
  style: "normal",
  subsets: ["latin"],
});
const body = Instrument_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  // Headings are set a little narrower, to answer the serif.
  axes: ["wdth"],
});
// Codes and job names are rare and mostly in the workspace, so the mono is
// fetched when a page uses it rather than preloaded with every document.
const code = JetBrains_Mono({
  variable: "--font-code",
  subsets: ["latin"],
  preload: false,
});

/**
 * Umbra is a private hub. It is never meant to be indexed, so the whole app
 * carries `noindex` on top of `robots.txt` and the `X-Robots-Tag` header set in
 * `next.config.ts`.
 *
 * Resolved per request rather than declared once, because the description is a
 * sentence and every sentence here is read in the language of whoever asked
 * for the page. The layout already reads the language to set `lang`, so this
 * costs nothing beyond the translator.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();

  return {
    // Read straight from the process rather than through `env()`: only the icon
    // and preview URLs depend on it, and a wrong origin costs a broken
    // thumbnail rather than a broken page.
    metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
    title: { default: "Umbra", template: "%s - Umbra" },
    description: t("meta.description"),
    applicationName: "Umbra",
    appleWebApp: {
      title: "Umbra",
      capable: true,
      statusBarStyle: "black-translucent",
    },
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: { index: false, follow: false },
    },
  };
}

/** Two weeks of sunrises and sunsets, the same for everything in one render. */
const sunAhead = cache(() => daylight(Date.now(), sunPlace()));

export async function generateViewport(): Promise<Viewport> {
  // The sun is read for a request, never once for a page made at build time.
  await headers();
  return {
    // The page runs under the notch and the home indicator, and the header and
    // the tab bar pad themselves with the safe-area insets, so a phone that has
    // them reads as an app rather than as a site in a letterbox.
    viewportFit: "cover",
    themeColor: barColor(sunAhead().night),
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [locale, requestHeaders] = await Promise.all([getLocale(), headers()]);
  // Made by `src/proxy.ts` for this request. The two inline scripts that run
  // before paint carry it, or the policy's `strict-dynamic` refuses them.
  const nonce = requestHeaders.get("x-nonce") ?? undefined;
  const sun = sunAhead();

  return (
    <html
      lang={locale}
      className={`${display.variable} ${body.variable} ${code.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <TextSizeScript nonce={nonce} />
        <DaylightScript daylight={sun} nonce={nonce} />
        <DaylightFollower daylight={sun} />
        <LocaleProvider locale={locale} serverName={serverName()}>
          {children}
          <Toaster position="bottom-right" />
        </LocaleProvider>
      </body>
    </html>
  );
}
