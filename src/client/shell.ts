import { useSuspenseQuery } from "@tanstack/react-query";

import { queryClient, readQuery } from "@/client/query";
import type { Shell } from "@/server/pages/shell";

/**
 * How long the frame around the pages is taken at its word when one moves from
 * a page to the next. A write reads it again at once.
 */
const FRESH_MS = 60_000;

const query = { ...readQuery("shell"), staleTime: FRESH_MS, gcTime: Infinity };

/** Takes what the document was written with, so the frame waits for nothing. */
export function readBoot() {
  const boot = document.getElementById("umbra-boot")?.textContent;
  if (!boot) throw new Error("The document carries no boot data.");
  queryClient.setQueryData(query.queryKey, JSON.parse(boot) as Shell);
}

export function useShell(): Shell {
  return useSuspenseQuery(query).data;
}

/** Everything under a layout is behind the door, so there is somebody. */
export function useAccount(): NonNullable<Shell["account"]> {
  const { account } = useShell();
  if (!account) throw new Error("Nobody is signed in.");
  return account;
}

/** The feed was just read: no dot until something newer comes. */
export function markNewsRead() {
  queryClient.setQueryData<Shell>(
    query.queryKey,
    (shell) => shell && { ...shell, newsUnread: false },
  );
}

/** Called on every move: reads the frame again once it has aged. */
export function catchUpShell(admin: boolean) {
  void queryClient.prefetchQuery(query);
  if (admin)
    void queryClient.prefetchQuery({
      ...readQuery("admin/shell"),
      staleTime: FRESH_MS,
    });
}
