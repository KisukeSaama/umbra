import Image from "@/components/image";

import { cn } from "@/lib/utils";

/**
 * A poster, or a quiet placeholder when the provider has none.
 *
 * Posters carry the page visually, so they get a real aspect ratio and no
 * layout shift: the frame exists before the image arrives.
 *
 * The hover lift only answers a `group` wrapper, so it is the wrapper that
 * decides: a link gets it, a poster with nowhere to go does not. A frame under
 * 7rem stays still either way: there three percent is a pixel or two, which
 * reads as a twitch. It is the frame that is measured, not the screen.
 */
export function Poster({
  src,
  alt,
  captioned = false,
  className,
  sizes = "(min-width: 1024px) 12rem, (min-width: 640px) 20vw, 40vw",
  preload = false,
}: {
  src: string | null;
  alt: string;
  /**
   * The title is printed next to the frame, so the picture carries no
   * alternative text of its own: a screen reader that reads both says the
   * title twice. The empty frame still names it, since there is nothing else
   * there to read.
   */
  captioned?: boolean;
  className?: string;
  sizes?: string;
  preload?: boolean;
}) {
  return (
    <div
      className={cn(
        "bg-secondary/60 border-border/60 @container relative aspect-[2/3] w-full overflow-hidden rounded-lg border",
        className,
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={captioned ? "" : alt}
          fill
          sizes={sizes}
          preload={preload}
          className="object-cover transition-transform duration-500 ease-out-quint @min-[7rem]:group-hover:scale-[1.03] @min-[7rem]:group-focus-visible:scale-[1.03]"
        />
      ) : (
        <div className="text-muted-foreground flex h-full items-center justify-center px-2 text-center text-xs">
          {alt}
        </div>
      )}
    </div>
  );
}
