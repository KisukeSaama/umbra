import type { ReactNode } from "react";

/**
 * What a section is opened to do, on the line of its name.
 *
 * The heading belongs to the shell and the action to the page, so the page
 * lifts it up there, to the edge of the content column. On a narrow screen the
 * name is in the bar, and the action is simply the first thing under it, as
 * wide as the screen.
 */
export function PageAction({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 max-lg:mb-6! max-sm:[&>.contents>button]:w-full max-sm:[&>button]:w-full lg:absolute lg:top-12 lg:right-[max(2.5rem,calc(100%-142.5rem))] lg:z-10 lg:h-15 lg:justify-end">
      {children}
    </div>
  );
}

/** The one button a section is about. Taken with `size="lg"`. */
export const BIG_BUTTON = "h-12 rounded-xl px-5 text-base";
