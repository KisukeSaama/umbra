"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * What a list is worked with, kept in reach while the list goes by.
 *
 * Pinned under the site header from the large breakpoint, for as long as the
 * element that holds it is on screen. A phone already keeps the header and the
 * name of the section there, and a third band would leave no room to work in.
 *
 * Whatever else pins under it has to know how tall it is, and that depends on
 * the counts, the language and the text size, so it is measured and written on
 * the element that holds the bar as `--umbra-bar`. `data-bar-stuck` is set
 * there too while rows pass underneath: that is when a ground is needed, and
 * at rest one would be a pale band across the sky of the page.
 */
export function PinnedBar({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = bar.current;
    const host = element?.parentElement;
    if (!element || !host) return;

    let crossing: IntersectionObserver | undefined;
    // The offset is in rem and only there from a breakpoint, so the line that
    // is watched is drawn again whenever the size changes.
    const size = new ResizeObserver(() => {
      host.style.setProperty("--umbra-bar", `${element.offsetHeight}px`);
      crossing?.disconnect();
      delete host.dataset.barStuck;
      const style = getComputedStyle(element);
      if (style.position !== "sticky") return;
      const line = Math.ceil(parseFloat(style.top)) + 1;
      crossing = new IntersectionObserver(
        ([entry]) => {
          const stuck =
            entry.intersectionRatio < 1 && entry.boundingClientRect.top < line;
          if (stuck) host.dataset.barStuck = "";
          else delete host.dataset.barStuck;
        },
        { rootMargin: `-${line}px 0px 0px 0px`, threshold: [0, 1] },
      );
      crossing.observe(element);
    });
    size.observe(element);

    return () => {
      size.disconnect();
      crossing?.disconnect();
      // The shell outlives the page, and the next one may have no bar.
      host.style.removeProperty("--umbra-bar");
      delete host.dataset.barStuck;
    };
  }, []);

  return (
    <div
      ref={bar}
      className={cn(
        "z-20 lg:sticky lg:top-16 in-data-bar-stuck:bg-background in-data-bar-stuck:shadow-[0_1px_0_var(--border)]",
        className,
      )}
    >
      {children}
    </div>
  );
}
