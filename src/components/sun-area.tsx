import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * How the area gives way to what follows.
 *
 * `melt`: the landscape ends in its own mist, on the colour of the page.
 * `covered`: the same, behind sheets that stand across its foot.
 * `slant`: cut on the lean of the collar, where it meets a black area or a
 * strip of pictures cut the same way. Two plain materials, never a landscape.
 * `full`: no foot of its own, it fills the glass or the footer covers it.
 */
type Edge = "melt" | "covered" | "slant" | "full";

/**
 * The area a page opens on: a lake in the morning mist by day, under the moon
 * after sunset.
 *
 * One per screen, at the top, and never on a screen that opens on a film: there
 * the picture is the colour. It carries the header with it, see
 * `data-umbra-top` in the stylesheet.
 */
export function SunArea({
  children,
  className,
  edge = "melt",
}: {
  children: ReactNode;
  className?: string;
  edge?: Edge;
}) {
  return (
    <div
      data-umbra-top="sun"
      data-covered={edge === "covered" ? "" : undefined}
      className={cn(
        "umbra-sun umbra-sky relative isolate overflow-hidden",
        edge === "melt" && "umbra-melt",
        edge === "slant" && "umbra-cut-foot umbra-collar",
        className,
      )}
    >
      {children}
    </div>
  );
}
