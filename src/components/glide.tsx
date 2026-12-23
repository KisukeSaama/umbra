import { useLayoutEffect, useRef } from "react";

/**
 * From where it is seen to where it now stands, by transform alone. The curve and
 * the time are the ones of the stylesheet, which is where they are decided.
 */
function travel(piece: HTMLElement, from: DOMRect, to: DOMRect) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  if (Math.hypot(x, y) < 1) return;
  const style = getComputedStyle(piece);
  piece.animate(
    {
      transform: [
        `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})`,
        "none",
      ],
    },
    {
      duration: parseFloat(style.transitionDuration) * 1000,
      easing: style.transitionTimingFunction,
    },
  );
}

/**
 * What marks the place you are at in a nav: one piece, which travels from the
 * entry you were on to the one you press, so the eye is led there instead of
 * looking for what changed.
 *
 * Pressed again under way, it leaves from where it is seen and not from where it
 * was going.
 *
 * It is laid under the entry carrying `aria-current`, inside the positioned
 * element it is put in. It only glides between two places: the first time, and
 * when a page of no section has been in between, it is simply there. A resize
 * or a font arriving moves it without a glide too.
 */
export function Glide({
  at,
  className,
}: {
  /** What the current entry depends on: the path. */
  at: string;
  className?: string;
}) {
  const mark = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const piece = mark.current;
    const frame = piece?.parentElement;
    if (!frame || !piece) return;

    const place = (glide: boolean) => {
      const entry = frame.querySelector<HTMLElement>("[aria-current=page]");
      if (!entry || entry.offsetWidth === 0) {
        piece.style.opacity = "0";
        return;
      }
      const from = frame.getBoundingClientRect();
      const was = piece.getBoundingClientRect();
      const shown = piece.style.opacity === "1";
      for (const run of piece.getAnimations()) run.cancel();
      const to = entry.getBoundingClientRect();
      piece.style.width = `${to.width}px`;
      piece.style.height = `${to.height}px`;
      piece.style.translate = `${to.left - from.left - frame.clientLeft + frame.scrollLeft}px ${to.top - from.top - frame.clientTop + frame.scrollTop}px`;
      piece.style.opacity = "1";
      if (glide && shown) travel(piece, was, to);
    };

    place(true);
    let first = true;
    const observer = new ResizeObserver(() => {
      if (!first) place(false);
      first = false;
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [at]);

  return (
    <span
      ref={mark}
      aria-hidden
      className={`umbra-glide bg-foreground night:bg-lit pointer-events-none absolute top-0 left-0 -z-10 ${className ?? ""}`}
      style={{ opacity: 0 }}
    />
  );
}
