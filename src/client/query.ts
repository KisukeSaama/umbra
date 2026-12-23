import {
  QueryCache,
  QueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { parse } from "devalue";

import type { Reads } from "@/server/pages";

/**
 * What the interface is drawn from.
 *
 * One read is one page or one part of a page, named in `src/server/pages`. Its
 * answer is kept by TanStack Query under that name and what was asked of it, so
 * going back is instant and what was on screen is there while the new answer
 * comes. Everything is read again after a write: see `useRouter().refresh`.
 */
export type ReadName = keyof Reads;

type ReadParams = Record<string, string | null | undefined>;

export class ReadError extends Error {
  constructor(
    readonly status: number,
    name: string,
  ) {
    super(`${name} answered ${status}`);
    this.name = "ReadError";
  }
}

async function fetchRead<Name extends ReadName>(
  name: Name,
  params: Record<string, string>,
  signal: AbortSignal,
): Promise<Reads[Name]> {
  const query = new URLSearchParams(params).toString();
  const response = await fetch(
    `/api/pages/${name}${query ? `?${query}` : ""}`,
    { signal },
  );
  if (!response.ok) throw new ReadError(response.status, name);
  return parse(await response.text()) as Reads[Name];
}

export function readQuery<Name extends ReadName>(
  name: Name,
  params: ReadParams = {},
) {
  // What is absent is left out, so the same question always has the same key.
  const asked = Object.fromEntries(
    Object.entries(params).filter(
      (entry): entry is [string, string] => !!entry[1],
    ),
  );
  return {
    queryKey: [name, asked] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchRead(name, asked, signal),
  };
}

export function useRead<Name extends ReadName>(
  name: Name,
  params?: ReadParams,
): Reads[Name] {
  return useSuspenseQuery(readQuery(name, params)).data;
}

/** An answer about the question itself: asking again changes nothing. */
const isRefusal = (error: unknown) =>
  error instanceof ReadError && error.status < 500 && error.status !== 429;

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      if (!(error instanceof ReadError)) return;
      // The session is over, or the role is no longer what it was: the server
      // decides where that leaves the reader, from a document of its own.
      if (error.status === 401) window.location.assign("/sign-in");
      if (error.status === 403) window.location.assign("/");
    },
  }),
  defaultOptions: {
    queries: {
      retry: (failures, error) => failures < 1 && !isRefusal(error),
      // The bell has a stream of its own, and a list must not move under a
      // reader who only looked at another window.
      refetchOnWindowFocus: false,
    },
  },
});
