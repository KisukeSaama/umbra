import { useSuspenseQuery } from "@tanstack/react-query";
import {
  Component,
  Suspense,
  lazy,
  useEffect,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  useLocation,
  useNavigationType,
  useParams,
  type RouteObject,
} from "react-router";

import {
  queryClient,
  ReadError,
  type ReadName,
  type readQuery,
} from "@/client/query";
import ErrorPage from "@/pages/error";
import NotFoundPage from "@/pages/not-found";
import type { Reads } from "@/server/pages";

type Where = {
  params: Record<string, string | undefined>;
  search: URLSearchParams;
};

/** What a page is given: its answer, and the query it was asked with. */
export type PageProps<Name extends ReadName> = {
  data: Reads[Name];
  search: URLSearchParams;
};

/** A page made of parts that read for themselves. */
export type PlainPageProps = { search: URLSearchParams };

/**
 * A page, as a route.
 *
 * Its code and its answer are asked for together the moment one goes there, and
 * its frame is drawn in the meantime. A change of query alone (a filter, a page
 * of a list) keeps what is on screen until the new rows are there.
 */
export function page<Name extends ReadName>(definition: {
  view: () => Promise<{ default: ComponentType<PageProps<Name>> }>;
  skeleton: ComponentType;
  read: (where: Where) => ReturnType<typeof readQuery<Name>>;
}): Pick<RouteObject, "loader" | "Component"> {
  const { view, skeleton: Skeleton, read } = definition;
  const View = lazy(view);

  function Body() {
    const { pathname, search: query } = useLocation();
    const params = useParams();
    const search = new URLSearchParams(query);
    const { data } = useSuspenseQuery(read({ params, search }));
    return (
      <Arrived key={pathname}>
        <View data={data} search={search} />
      </Arrived>
    );
  }

  return {
    loader: ({ request, params }) => {
      void view().catch(() => {});
      void queryClient.prefetchQuery(
        read({ params, search: new URL(request.url).searchParams }),
      );
      return null;
    },
    Component: () => (
      <Frame fallback={<Skeleton />}>
        <Body />
      </Frame>
    ),
  };
}

export function plainPage(definition: {
  view: () => Promise<{ default: ComponentType<PlainPageProps> }>;
  skeleton: ComponentType;
}): Pick<RouteObject, "loader" | "Component"> {
  const { view, skeleton: Skeleton } = definition;
  const View = lazy(view);

  function Body() {
    const { search } = useLocation();
    return (
      <Arrived>
        <View search={new URLSearchParams(search)} />
      </Arrived>
    );
  }

  return {
    loader: () => {
      void view().catch(() => {});
      return null;
    },
    Component: () => (
      <Frame fallback={<Skeleton />}>
        <Body />
      </Frame>
    ),
  };
}

/** One per address, so a page never shows the frame or the failure of another. */
function Frame({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  const { pathname, key } = useLocation();
  return (
    <Failure key={pathname} place={key}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </Failure>
  );
}

type FailureProps = { place: string; children: ReactNode };

class Failure extends Component<FailureProps, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(previous: FailureProps) {
    if (this.state.error && previous.place !== this.props.place) this.reset();
  }

  reset = () => {
    queryClient.removeQueries({
      predicate: ({ state }) => state.status === "error",
    });
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (error instanceof ReadError) {
      if (error.status === 404) return <NotFoundPage />;
      // On the way to another document: see `queryClient`.
      if (error.status === 401 || error.status === 403) return null;
    }
    return <ErrorPage error={error} reset={this.reset} />;
  }
}

/** Where `ScrollRestoration` keeps what it knows when the tab is reloaded. */
export const SCROLL_KEY = "umbra:scroll";

/**
 * Puts the reader where the address says once there is something to scroll: on
 * the line a hash names, or where they were when a page is opened again and had
 * to be read first.
 */
function Arrived({ children }: { children: ReactNode }) {
  const { hash, key } = useLocation();
  const moved = useNavigationType();

  useEffect(() => {
    if (moved === "POP") {
      const kept = keptScroll(key);
      if (kept) {
        window.scrollTo(0, kept);
        return;
      }
    }
    if (hash)
      document
        .getElementById(decodeURIComponent(hash.slice(1)))
        ?.scrollIntoView();
  }, [hash, key, moved]);

  return children;
}

function keptScroll(key: string): number | undefined {
  try {
    const kept = JSON.parse(
      sessionStorage.getItem(SCROLL_KEY) ?? "{}",
    ) as Record<string, number>;
    return kept[key];
  } catch {
    return undefined;
  }
}
