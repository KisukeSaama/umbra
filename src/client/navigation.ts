import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router";

import { queryClient } from "@/client/query";

type Move = {
  /** `false` leaves the reader where they are: the same page, asked again. */
  scroll?: boolean;
};

/**
 * Moving, and reading again.
 *
 * Each returns a promise, so a transition that hands it back stays pending until
 * what was asked for is on screen: `start(() => router.refresh())`.
 */
export function useRouter() {
  const navigate = useNavigate();
  return useMemo(
    () => ({
      push: async (href: string, { scroll = true }: Move = {}) =>
        navigate(href, { preventScrollReset: !scroll }),
      replace: async (href: string, { scroll = true }: Move = {}) =>
        navigate(href, { replace: true, preventScrollReset: !scroll }),
      back: async () => navigate(-1),
      /** After a write: everything on screen is asked for again. */
      refresh: () => queryClient.invalidateQueries(),
    }),
    [navigate],
  );
}

export function usePathname(): string {
  return useLocation().pathname;
}
