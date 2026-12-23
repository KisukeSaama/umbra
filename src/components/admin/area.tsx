import type { ReactNode } from "react";

import type { AdminTone } from "@/components/admin/nav-links";
import { cn } from "@/lib/utils";

/**
 * The strong area a section opens on, from the sidebar to the edge of the
 * screen and up under the name of the section.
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
        "umbra-cut-foot relative isolate -mx-4 mb-10! px-4 pt-6 pb-[calc(var(--umbra-slant)+1.5rem)] sm:-mx-6 sm:mb-12! sm:px-6 lg:-mx-10 lg:px-10",
        // The height of the name above: see the `h1` of the shell.
        "-mt-6 lg:-mt-37 lg:pt-37",
        tone === "sun" ? "umbra-sun" : "dark umbra-night dark:bg-card!",
        className,
      )}
    >
      {tone === "sun" ? (
        <div className="umbra-beam absolute inset-0 -z-10" aria-hidden />
      ) : null}
      {/* Not positioned: the action hangs from the area itself. */}
      <div className="max-w-[75rem]">{children}</div>
    </section>
  );
}
