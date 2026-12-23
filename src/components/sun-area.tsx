import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The orange area a page opens on, with its beam, cut on the slant at its foot.
 *
 * One per screen, at the top, and never on a screen that opens on a film: there
 * the picture is the colour. It carries the header with it, see
 * `data-umbra-top` in the stylesheet.
 */
export function SunArea({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-umbra-top="sun"
      className={cn(
        "umbra-sun umbra-cut-foot relative isolate overflow-hidden",
        className,
      )}
    >
      <div className="umbra-beam absolute inset-0 -z-10" aria-hidden />
      {children}
    </div>
  );
}
