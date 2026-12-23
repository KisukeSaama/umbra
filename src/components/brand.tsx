import Image from "@/components/image";

import logoMark from "@/assets/logo-mark.png";
import seated from "@/assets/umbra/seated.webp";
import seatedSmall from "@/assets/umbra/seated-small.webp";
import walk from "@/assets/umbra/walk.webp";
import walkSmall from "@/assets/umbra/walk-small.webp";
import howl from "@/assets/umbra/howl.webp";
import howlSmall from "@/assets/umbra/howl-small.webp";
import rest from "@/assets/umbra/rest.webp";
import restSmall from "@/assets/umbra/rest-small.webp";
import sniff from "@/assets/umbra/sniff.webp";
import sniffSmall from "@/assets/umbra/sniff-small.webp";
import sleep from "@/assets/umbra/sleep.webp";
import sleepSmall from "@/assets/umbra/sleep-small.webp";
import puzzled from "@/assets/umbra/puzzled.webp";
import puzzledSmall from "@/assets/umbra/puzzled-small.webp";
import { cn } from "@/lib/utils";

/**
 * The Umbra mark: the dog, cropped to the head and the letter it carries.
 *
 * The full figure loses its subject below roughly 40px, so anything small (the
 * header, the footer, a tab) gets this crop instead of a shrunken portrait.
 */
export function UmbraMark({ className }: { className?: string }) {
  return (
    <Image
      src={logoMark}
      alt=""
      aria-hidden="true"
      sizes="64px"
      className={cn("size-8 shrink-0 object-contain", className)}
    />
  );
}

/** Each at two widths: the first number is how wide the large one is. */
const POSES = {
  seated: [910, seated, seatedSmall],
  walk: [984, walk, walkSmall],
  howl: [716, howl, howlSmall],
  rest: [1184, rest, restSmall],
  sniff: [914, sniff, sniffSmall],
  sleep: [1184, sleep, sleepSmall],
  puzzled: [737, puzzled, puzzledSmall],
} as const;

export type UmbraPose = keyof typeof POSES;

/**
 * The dog, whole: by the lake that opens a page, and at the foot of every one.
 * One dog, and a posture for each place, so two on a page are never the same
 * picture twice. Seated with the letter is the logo, and is where it greets.
 *
 * `sizes` is how wide it is drawn. A browser that shrinks a picture four times
 * over skips pixels, and the edge of the coat comes out in steps. `alt` describes it where it is the subject, on the front door
 * and on sign-in, and stays empty where it only keeps company.
 */
export function UmbraFigure({
  pose = "seated",
  alt,
  className,
  sizes = "(min-width: 640px) 18rem, 12rem",
  preload = false,
}: {
  pose?: UmbraPose;
  alt: string;
  className?: string;
  sizes?: string;
  preload?: boolean;
}) {
  const [width, large, small] = POSES[pose];
  return (
    <Image
      src={large}
      srcSet={`${small} 480w, ${large} ${width}w`}
      alt={alt}
      sizes={sizes}
      preload={preload}
      // No blurred placeholder: the figure is cut out on transparency, and the
      // stand-in comes out as a pale block over the night theme for the instant
      // before the picture arrives, which reads as a fault rather than a wait.
      className={cn("h-auto w-full object-contain select-none", className)}
    />
  );
}

/**
 * The lockup. The second line is the whole point of the product: Umbra is not a
 * standalone site, it is the front door of one specific server.
 */
export function UmbraWordmark({
  forLabel,
  className,
  compact = false,
  withMark = true,
  markOnlyBelowSm = false,
}: {
  forLabel: string;
  className?: string;
  compact?: boolean;
  /** Dropped where the full figure already stands above, to show one dog, not two. */
  withMark?: boolean;
  /** On a phone, the mark alone, for a header row that needs the room. The
      name stays for a screen reader: it is what the link home is called. */
  markOnlyBelowSm?: boolean;
}) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      {withMark ? (
        <UmbraMark className={compact ? "size-9" : "size-11"} />
      ) : null}
      <span
        className={cn(
          "flex flex-col leading-none",
          markOnlyBelowSm && "max-sm:sr-only",
        )}
      >
        <span
          className={cn(
            "font-heading leading-none",
            compact ? "text-[1.75rem]" : "text-4xl",
          )}
        >
          Umbra
        </span>
        <span
          className={cn(
            "text-muted-foreground whitespace-nowrap",
            compact ? "text-xs leading-tight" : "mt-1 text-base",
          )}
        >
          {forLabel}
        </span>
      </span>
    </span>
  );
}
