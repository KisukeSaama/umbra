import Image from "@/components/image";

import { cn } from "@/lib/utils";

/**
 * What a month looked like, cut on the slant and set edge to edge.
 *
 * What a look back is announced with and what its page opens on, so the two are
 * recognised as one thing. The cut is the one of every area of the site, and
 * every slice is as wide as the next: an uneven one reads as a mistake before
 * it reads as emphasis. The lean is a share of the height, so it is the same
 * angle at every size. Stills rather than posters, whose names would be cut
 * mid-word. Decorative: the titles are all named further down.
 */
export function PictureStrip({
  pictures,
  eager = false,
  className,
  stripClassName,
}: {
  pictures: string[];
  /** Fetched first, on the page that opens on it. */
  eager?: boolean;
  /** The frame, which has to have a height of its own. */
  className?: string;
  /**
   * `--bleed-l` and `--bleed-r`, 1 where the strip fills the frame to its edge
   * and 0 where its slant shows. The slice at a filled edge is cut straight and
   * given half a lean more, so as much of it is seen as of the others.
   */
  stripClassName?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn("[container-type:size] overflow-hidden", className)}
    >
      <div
        className={cn(
          "ml-[calc(var(--bleed-l,0)*-8cqh)] mr-[calc(var(--bleed-r,0)*-8cqh)] flex h-full",
          stripClassName,
        )}
      >
        {pictures.map((src) => (
          <div
            key={src}
            className="relative h-full min-w-0 flex-1 [--l:1] [--r:1] [clip-path:polygon(calc(var(--l)*16cqh)_0,100%_0,calc(100%-var(--r)*16cqh)_100%,0_100%)] first:[--l:calc(1-var(--bleed-l,0))] last:[--r:calc(1-var(--bleed-r,0))] not-first:-ml-[calc(16cqh-0.375rem)]"
          >
            <Image
              src={src}
              alt=""
              fill
              sizes="48rem"
              preload={eager}
              className="object-cover"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
