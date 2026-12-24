import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * What a list is worked with, kept in reach while the list goes by.
 *
 * Pinned for as long as the element that holds it is on screen: under the site
 * header on a wide one, and on a narrow one under the bar that names the
 * section, the header having left with the page to make room for it. A phone
 * held sideways has no height to give, and there the bar goes by.
 *
 * Whatever else pins under it has to know how tall it is, and that depends on
 * the counts, the language and the text size, so it is measured and written on
 * the element that holds the bar as `--umbra-bar`. `data-bar-stuck` is set
 * there too while rows pass underneath: that is when a ground is needed, and
 * at rest one would be a pale band across the sky of the page.
 *
 * What is pressed on the bar changes the list, not the place: the links above a
 * list leave the scroll alone, and when another list is `showing` the bar stays
 * exactly where it was with the first row under it. The shell keeps the page
 * tall enough for that when the new list is a short one.
 */
export function PinnedBar({
  showing,
  className,
  children,
}: {
  /** Says which list is below: its filters, its order, its page. */
  showing?: string;
  className?: string;
  children: ReactNode;
}) {
  const bar = useRef<HTMLDivElement>(null);

  const shown = useRef(showing);
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element || shown.current === showing) return;
    shown.current = showing;
    const style = getComputedStyle(element);
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    // Where the bar pins, or under the section bar where it does not.
    const line =
      style.position === "sticky" ? parseFloat(style.top) : 3.5 * rem;
    element.style.position = "static";
    const above = line - element.getBoundingClientRect().top;
    element.style.position = "";
    if (above > 0) window.scrollBy({ top: -above, behavior: "instant" });
  }, [showing]);

  useEffect(() => {
    const element = bar.current;
    const host = element?.parentElement;
    if (!element || !host) return;

    let crossing: IntersectionObserver | undefined;
    // The offset is in rem and changes with the width of the screen, so the
    // line that is watched is drawn again whenever the size changes.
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
      data-pinned-bar
      className={cn(
        // As wide as the page, so its ground has no edge of its own.
        "top-(--umbra-sticky-top) z-20 -mx-4 px-4 py-2 sm:-mx-6 sm:px-6 lg:sticky lg:-mx-10 lg:px-10 [@media(min-height:30rem)]:sticky in-data-bar-stuck:bg-background in-data-bar-stuck:shadow-[0_1px_0_var(--border)]",
        className,
      )}
    >
      {children}
    </div>
  );
}
