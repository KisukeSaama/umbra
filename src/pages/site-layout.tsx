import { Outlet } from "react-router";

import { useAccount, useShell } from "@/client/shell";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TabBar } from "@/components/tab-bar";
import { useTranslator } from "@/lib/i18n/client";

/**
 * Umbra is private: everything under this layout needs a member's session,
 * which only somebody the server is shared with is ever handed.
 *
 * The document is not served to anybody else, and every read behind a page
 * checks for itself: see `src/server/pages/read.ts`.
 */
export default function SiteLayout() {
  const t = useTranslator();
  const account = useAccount();
  const { newsUnread } = useShell();

  return (
    <>
      <a href="#content" className="umbra-skip">
        {t("common.skipToContent")}
      </a>
      <SiteHeader />
      {/* As tall as the screen while it is empty or being read, so the footer does not
          come up and be pushed away again; then only as tall as what it holds,
          and a short page has nothing to scroll. */}
      <main
        id="content"
        className="relative flex-1 has-data-umbra-flush:flex has-data-umbra-flush:flex-col has-[>:only-child]:min-h-[calc(100svh-4rem)] has-[>[aria-busy=true]]:min-h-[calc(100svh-4rem)]"
      >
        {/*
         * The weather, shared by every screen.
         *
         * With a sky behind the home page alone, every move away from it would
         * swap an atmosphere for flat paper and read as a jump between two
         * sites. The same glow sits at the top of every page, barely lit, and the sticky header keeps one tint under it
         * wherever you land: going home changes how bright the top of the page
         * is, not whether it is there at all.
         */}
        <div
          className="umbra-glow umbra-dawn pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26rem]"
          aria-hidden
        />
        <Outlet />
      </main>
      <SiteFooter />
      <TabBar isStaff={account.role !== "member"} newsUnread={newsUnread} />
    </>
  );
}
