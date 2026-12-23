import Link from "@/components/link";

import { formatScore } from "@/components/formatting";
import { NightPicture, Still } from "@/components/night-picture";
import { Poster } from "@/components/poster";
import { buttonVariants } from "@/components/ui/button";
import { formatRuntime } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";
import { backdropUrl } from "@/lib/tmdb-images";
import { type Highlight, type RecapTitle, titleKey } from "@/lib/recap";
import { bindPunctuation } from "@/lib/typography";
import { cn } from "@/lib/utils";

/** The figure a scene is told with, written for the reader. */
function figureOf({ kind, value }: Highlight, locale: Locale): string {
  switch (kind) {
    case "marathon":
      return formatRuntime(value);
    case "hours":
      return formatRuntime(value * 60);
    case "gem":
      return formatScore(value, locale);
    default:
      return String(value);
  }
}

type SceneProps = { highlight: Highlight; t: Translator; locale: Locale };

/** On the paper, with air around it: a figure to rest on before the crowd. */
export function QuietScene({ highlight, t, locale }: SceneProps) {
  return (
    <section
      aria-labelledby={`recap-${highlight.kind}`}
      className="umbra-rise grid items-center gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"
    >
      <Words highlight={highlight} t={t} locale={locale} />
      <Posters titles={highlight.titles} />
    </section>
  );
}

/** On black and across the whole page, the second time the lights go down. */
export function LoudScene({ highlight, t, locale }: SceneProps) {
  const [title] = highlight.titles;
  const picture = backdropUrl(highlight.backdropPath);
  return (
    <section
      aria-labelledby={`recap-${highlight.kind}`}
      className="dark umbra-night relative isolate overflow-hidden [clip-path:polygon(0_var(--umbra-slant),100%_0,100%_calc(100%-var(--umbra-slant)),0_100%)] dark:[--background:var(--card)]!"
    >
      {picture ? (
        <>
          <NightPicture>
            <Still backdropUrl={picture} posterUrl={title.posterUrl} />
          </NightPicture>
          <PhoneScrim />
        </>
      ) : null}
      <div
        className={cn(
          "umbra-container relative grid items-center gap-x-16 gap-y-8 py-[calc(var(--umbra-slant)+4rem)]",
          picture
            ? "min-h-[36rem] content-end lg:content-center"
            : "lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]",
        )}
      >
        <div className="umbra-rise">
          <Words highlight={highlight} t={t} locale={locale} />
          {picture ? (
            <Link
              href={`/title/${title.kind}/${title.providerId}`}
              className={cn(
                buttonVariants({ size: "lg", variant: "ghost" }),
                "mt-7 h-13 rounded-xl px-6 text-base",
              )}
            >
              {t("recap.titlePage")}
            </Link>
          ) : null}
        </div>
        {picture ? null : <Posters titles={highlight.titles} />}
      </div>
    </section>
  );
}

/** On a phone the words stand on the picture rather than beside it. */
export function PhoneScrim() {
  return (
    <div
      aria-hidden
      className="from-background via-background/85 absolute inset-x-0 bottom-0 h-4/5 bg-linear-to-t via-55% to-transparent lg:hidden"
    />
  );
}

function Words({ highlight, t, locale }: SceneProps) {
  const { kind, titles } = highlight;
  return (
    <div>
      <h2 id={`recap-${kind}`} className="umbra-heading-1 text-balance">
        {t(`recap.highlight.${kind}`)}
      </h2>
      {/* The figure is the scene, so it is sized like one. */}
      <p className="mt-3 text-7xl leading-none tabular-nums sm:text-8xl lg:text-9xl">
        {figureOf(highlight, locale)}
      </p>
      <p className="mt-5 max-w-[36ch] text-xl leading-snug text-pretty">
        {bindPunctuation(
          t(`recap.highlight.${kind}.line`, { title: titles[0].title }),
        )}
      </p>
    </div>
  );
}

function Posters({ titles }: { titles: RecapTitle[] }) {
  const alone = titles.length === 1;
  return (
    <ul className="flex gap-3 sm:gap-4 lg:justify-end">
      {titles.map((title) => (
        <li
          key={titleKey(title)}
          className={alone ? "w-44 sm:w-72" : "w-1/4 max-w-36"}
        >
          <Link
            href={`/title/${title.kind}/${title.providerId}`}
            title={title.title}
            className="group focus-visible:outline-ring block rounded-lg outline-2 outline-offset-2 outline-transparent"
          >
            <Poster src={title.posterUrl} alt={title.title} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
