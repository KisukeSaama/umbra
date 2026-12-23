import type { ReactNode } from "react";

import type { AdminTone } from "@/components/admin/nav-links";
import { cn } from "@/lib/utils";

/**
 * The strong area a section opens on, from the sidebar to the edge of the
 * screen and up under the name of the section.
 *
 * The misty one ends straight: it is a tint of the page, and people work here.
 * The black one keeps the slant, as everywhere black meets paper.
 *
 * The name itself is drawn by the shell, which reads the colour of the area
 * from `nav-links`: a section that has one must open on it, its skeleton too,
 * and give it the colour written there. Everything on it reads its tokens from
 * the area, so nothing standing here says a colour.
 */
export function AdminArea({
  tone,
  children,
  className,
}: {
  tone: AdminTone;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      data-area
      className={cn(
        "relative isolate -mx-4 mb-10! px-4 pt-6 sm:-mx-6 sm:mb-12! sm:px-6 lg:-mx-10 lg:px-10",
        // The height of the name above: see the `h1` of the shell.
        "-mt-6 lg:-mt-37 lg:pt-37",
        tone === "sun"
          ? "umbra-sun border-b pb-8"
          : "dark umbra-night dark:bg-card! umbra-cut-foot pb-[calc(var(--umbra-slant)+1.5rem)]",
        className,
      )}
    >
      {/* Not positioned: the action hangs from the area itself. */}
      <div className="max-w-[140rem]">{children}</div>
    </section>
  );
}
