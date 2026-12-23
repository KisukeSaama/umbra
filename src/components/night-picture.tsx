import Image from "@/components/image";

import { cn } from "@/lib/utils";

/**
 * The picture that fills a night room, and the dark it dissolves into.
 *
 * Sharp and as large as the room, laid back only where something is read over
 * it: from the side the words stand on and at the foot on a wide screen, at the
 * foot alone on a phone, where the words are under the picture. The side is
 * measured from the column of text and not from the edge of the glass, since on
 * a wide screen that column stands in the middle. It holds as far as a line is
 * long, then the picture opens up. See `umbra-dusk`. A page whose words start
 * further in says by how much with `--words`.
 *
 * It fills whatever positioned frame it is put in and says nothing to a screen
 * reader, since the title is written beside it.
 */
export function NightPicture({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 h-[max(30rem,56vw)] max-h-full overflow-hidden lg:h-full",
        className,
      )}
    >
      {children}
      <div className="umbra-dusk absolute inset-0" />
    </div>
  );
}

/**
 * What a title has to show for itself: its own picture, or its poster out of
 * focus when the provider has none, so the room keeps the colours of the film.
 * With neither, the low glow of the home page.
 */
export function Still({
  backdropUrl,
  posterUrl,
  preload = false,
  onSettled,
}: {
  backdropUrl: string | null;
  posterUrl: string | null;
  preload?: boolean;
  /** Told once the picture can be shown, or never will be. */
  onSettled?: () => void;
}) {
  if (!backdropUrl && !posterUrl)
    return <div className="umbra-glow absolute inset-0" />;
  return backdropUrl ? (
    <Image
      src={backdropUrl}
      alt=""
      fill
      sizes="(min-width: 1024px) 100vw, 180vw"
      preload={preload}
      onLoad={onSettled}
      onError={onSettled}
      className="object-cover object-[60%_20%]"
    />
  ) : (
    <Image
      src={posterUrl as string}
      alt=""
      fill
      sizes="20rem"
      preload={preload}
      onLoad={onSettled}
      onError={onSettled}
      className="scale-125 object-cover opacity-70 blur-3xl"
    />
  );
}
