import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * The picture that fills a night room, and the dark it dissolves into.
 *
 * Sharp and as large as the room, laid back only where something is read over
 * it: from the side the words stand on and at the foot on a wide screen, at the
 * foot alone on a phone, where the words are under the picture. The side is
 * measured in rem and not in shares of the screen, because the column of text
 * is: on a wide one the picture opens up rather than fading for longer. A page
 * whose words start further in says by how much with `--words`.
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
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--background)_62%,transparent),color-mix(in_oklab,var(--background)_12%,transparent)_42%,color-mix(in_oklab,var(--background)_84%,transparent)_76%,var(--background)_96%)] lg:bg-[linear-gradient(to_right,var(--background),color-mix(in_oklab,var(--background)_90%,transparent)_calc(24rem_+_var(--words,0rem)),color-mix(in_oklab,var(--background)_62%,transparent)_calc(42rem_+_var(--words,0rem)),transparent_calc(68rem_+_var(--words,0rem))),linear-gradient(to_bottom,color-mix(in_oklab,var(--background)_55%,transparent),transparent_12rem,transparent_58%,var(--background))]" />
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
