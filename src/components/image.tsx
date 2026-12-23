import type { ComponentProps, CSSProperties } from "react";

import { UPLOAD_WIDTHS } from "@/lib/announcements";

/**
 * The widths the provider serves its pictures in. Any picture exists in any of
 * them, already compressed for the browser that asks, so the machine Umbra
 * shares with the media server resizes nothing.
 */
const NARROW = [92, 154, 185, 342, 500, 780].map((width) => ({
  size: `w${width}`,
  width,
}));
/** A picture that fills a room, up to the largest there is. */
const WIDE = [
  { size: "w780", width: 780 },
  { size: "w1280", width: 1280 },
  { size: "w1920_and_h1080_multi_faces", width: 1920 },
  { size: "original", width: 3840 },
];
/** The visual of a note, which Umbra serves in `UPLOAD_WIDTHS`. */
const OWN = /^\/api\/uploads\/[0-9a-f]{64}\.webp$/;
const PROVIDER = /^(https:\/\/image\.tmdb\.org\/t\/p)\/([^/]+)(\/.+)$/;

const FILL: CSSProperties = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
};

/**
 * A picture, at the size it is shown.
 *
 * One from the provider is asked for in the width its place calls for, which is
 * what `sizes` says, and so is the visual of a note, which Umbra redraws; any
 * other is served as it is, or in the widths `srcSet` names. It waits to be scrolled
 * towards unless `preload` says it is what the page opens on.
 */
export default function Image({
  src,
  alt,
  fill = false,
  sizes,
  srcSet,
  preload = false,
  loading,
  style,
  ...props
}: Omit<ComponentProps<"img">, "src"> & {
  src: string;
  alt: string;
  /** Takes the whole of the nearest positioned parent. */
  fill?: boolean;
  preload?: boolean;
}) {
  const [, base, size, path] = PROVIDER.exec(src) ?? [];
  const widths = size === "original" ? WIDE : NARROW;
  const natural = Number(props.width) || 0;
  const candidates = path
    ? widths.map((one) => `${base}/${one.size}${path} ${one.width}w`).join(", ")
    : OWN.test(src) && natural
      ? [
          ...UPLOAD_WIDTHS.filter((width) => width < natural).map(
            (width) => `${src}?w=${width} ${width}w`,
          ),
          `${src} ${natural}w`,
        ].join(", ")
      : srcSet;

  return (
    // Before `src`, or a browser starts on it and then changes its mind.
    <img
      sizes={
        candidates
          ? (sizes ?? (props.width ? `${props.width}px` : "100vw"))
          : undefined
      }
      srcSet={candidates}
      loading={loading ?? (preload ? "eager" : "lazy")}
      fetchPriority={preload ? "high" : undefined}
      decoding="async"
      // Where a picture is shown is nobody else's business.
      referrerPolicy={path ? "no-referrer" : undefined}
      alt={alt}
      src={src}
      style={fill ? { ...FILL, ...style } : style}
      {...props}
    />
  );
}
