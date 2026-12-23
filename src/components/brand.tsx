import Image from "@/components/image";

import logoMark from "@/assets/logo-mark.png";
import seated from "@/assets/umbra/seated.webp";
import seatedSmall from "@/assets/umbra/seated-small.webp";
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

/**
 * The dog, whole and seated with its letter: the drawing of the logo, and the
 * only one there is. At most one on a page, and none where it has nothing to do.
 *
 * `sizes` is how wide it is drawn. A browser that shrinks a picture four times
 * over skips pixels, and the edge of the coat comes out in steps. `alt` describes it
 * where it is the subject, on the front door and on sign-in, and stays empty
 * where it only keeps company.
 */
export function UmbraFigure({
  alt,
  className,
  sizes = "(min-width: 640px) 18rem, 12rem",
  preload = false,
}: {
  alt: string;
  className?: string;
  sizes?: string;
  preload?: boolean;
}) {
  return (
    <Image
      src={seated}
      srcSet={`${seatedSmall} 480w, ${seated} 910w`}
      width={910}
      height={1100}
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
