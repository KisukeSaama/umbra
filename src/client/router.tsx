import { useEffect, type ReactNode } from "react";
import {
  createBrowserRouter,
  Outlet,
  ScrollRestoration,
  useLocation,
} from "react-router";

import { page, plainPage, SCROLL_KEY } from "@/client/page";
import { readQuery } from "@/client/query";
import { catchUpShell, useShell } from "@/client/shell";
import { DaylightFollower } from "@/components/daylight";
import { Toaster } from "@/components/ui/sonner";
import { LocaleProvider } from "@/lib/i18n/client";
import ActivityLoading from "@/pages/activity/loading";
import AccountsLoading from "@/pages/admin/accounts/loading";
import AnnouncementsLoading from "@/pages/admin/announcements/loading";
import AdminLayout from "@/pages/admin/layout";
import AdminLoading from "@/pages/admin/loading";
import SearchSitesLoading from "@/pages/admin/search-sites/loading";
import SeriesLoading from "@/pages/admin/series/loading";
import StorageLoading from "@/pages/admin/storage/loading";
import SyncLoading from "@/pages/admin/sync/loading";
import DiscoverLoading from "@/pages/discover/loading";
import ErrorPage from "@/pages/error";
import HomeLoading from "@/pages/home/loading";
import MonthLoading from "@/pages/month/loading";
import NewsLoading from "@/pages/news/loading";
import NotFoundPage from "@/pages/not-found";
import PersonLoading from "@/pages/person/loading";
import SignInPage from "@/pages/sign-in/page";
import SiteLayout from "@/pages/site-layout";
import TitleLoading from "@/pages/title/loading";

/**
 * Every address of Umbra. `src/server/document.ts` knows the same ones, for the
 * status of the document and for who is let in.
 */
export const router = createBrowserRouter([
  {
    Component: Root,
    ErrorBoundary: LastResort,
    HydrateFallback: () => null,
    children: [
      { path: "sign-in", Component: SignInPage },
      {
        Component: SiteLayout,
        children: [
          {
            index: true,
            ...page({
              view: () => import("@/pages/home/page"),
              skeleton: HomeLoading,
              read: () => readQuery("home"),
            }),
          },
          {
            path: "activity",
            ...page({
              view: () => import("@/pages/activity/page"),
              skeleton: ActivityLoading,
              read: ({ search }) =>
                readQuery("activity", {
                  requests: search.get("requests"),
                  reports: search.get("reports"),
                  done: search.get("done"),
                }),
            }),
          },
          {
            path: "discover",
            ...plainPage({
              view: () => import("@/pages/discover/page"),
              skeleton: DiscoverLoading,
            }),
          },
          {
            path: "news",
            ...page({
              view: () => import("@/pages/news/page"),
              skeleton: NewsLoading,
              read: ({ search }) =>
                readQuery("news", { page: search.get("page") }),
            }),
          },
          {
            path: "news/:month",
            ...page({
              view: () => import("@/pages/month/page"),
              skeleton: MonthLoading,
              read: ({ params }) =>
                readQuery("news/month", { month: params.month }),
            }),
          },
          {
            path: "person/:id",
            ...page({
              view: () => import("@/pages/person/page"),
              skeleton: PersonLoading,
              read: ({ params }) => readQuery("person", { id: params.id }),
            }),
          },
          {
            path: "title/:kind/:id",
            ...page({
              view: () => import("@/pages/title/page"),
              skeleton: TitleLoading,
              read: ({ params }) =>
                readQuery("title", { kind: params.kind, id: params.id }),
            }),
          },
          { path: "*", Component: NotFoundPage },
        ],
      },
      {
        path: "admin",
        Component: AdminLayout,
        children: [
          {
            index: true,
            ...page({
              view: () => import("@/pages/admin/desk/page"),
              skeleton: AdminLoading,
              read: () => readQuery("admin/desk"),
            }),
          },
          {
            path: "accounts",
            ...page({
              view: () => import("@/pages/admin/accounts/page"),
              skeleton: AccountsLoading,
              read: ({ search }) =>
                readQuery("admin/accounts", {
                  q: search.get("q"),
                  sort: search.get("sort"),
                  page: search.get("page"),
                }),
            }),
          },
          {
            path: "announcements",
            ...page({
              view: () => import("@/pages/admin/announcements/page"),
              skeleton: AnnouncementsLoading,
              read: ({ search }) =>
                readQuery("admin/announcements", {
                  edit: search.get("edit"),
                  page: search.get("page"),
                }),
            }),
          },
          {
            path: "reports",
            ...page({
              view: () => import("@/pages/admin/reports/page"),
              skeleton: AdminLoading,
              read: ({ search }) => readQuery("admin/reports", queue(search)),
            }),
          },
          {
            path: "requests",
            ...page({
              view: () => import("@/pages/admin/requests/page"),
              skeleton: AdminLoading,
              read: ({ search }) => readQuery("admin/requests", queue(search)),
            }),
          },
          {
            path: "search-sites",
            ...page({
              view: () => import("@/pages/admin/search-sites/page"),
              skeleton: SearchSitesLoading,
              read: () => readQuery("admin/search-sites"),
            }),
          },
          {
            path: "series",
            ...page({
              view: () => import("@/pages/admin/series/page"),
              skeleton: SeriesLoading,
              read: ({ search }) =>
                readQuery("admin/series", {
                  show: search.get("show"),
                  q: search.get("q"),
                  page: search.get("page"),
                }),
            }),
          },
          {
            path: "storage",
            ...page({
              view: () => import("@/pages/admin/storage/page"),
              skeleton: StorageLoading,
              read: () => readQuery("admin/storage"),
            }),
          },
          {
            path: "sync",
            ...page({
              view: () => import("@/pages/admin/sync/page"),
              skeleton: SyncLoading,
              read: () => readQuery("admin/sync"),
            }),
          },
          { path: "*", Component: NotFoundPage },
        ],
      },
    ],
  },
]);

function queue(search: URLSearchParams) {
  return {
    stage: search.get("stage"),
    order: search.get("order"),
    q: search.get("q"),
    kind: search.get("kind"),
    page: search.get("page"),
  };
}

/** What every screen has, signed in or not. */
function Words({ children }: { children: ReactNode }) {
  const { locale, serverName } = useShell();

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <LocaleProvider locale={locale} serverName={serverName}>
      {children}
    </LocaleProvider>
  );
}

function Root() {
  const { daylight, account } = useShell();
  const { pathname } = useLocation();
  const admin = pathname.startsWith("/admin");

  useEffect(() => {
    if (account) catchUpShell(admin && account.role !== "member");
  }, [pathname, admin, account]);

  return (
    <Words>
      <DaylightFollower daylight={daylight} />
      <Outlet />
      <Toaster position="bottom-right" />
      <ScrollRestoration storageKey={SCROLL_KEY} />
    </Words>
  );
}

/** The frame itself failed. There is nothing left to keep, so all of it goes. */
function LastResort() {
  return (
    <Words>
      <ErrorPage reset={() => window.location.reload()} />
    </Words>
  );
}
