import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { UmbraFigure } from "@/components/brand";
import { SearchField } from "@/components/command-palette";
import { SparkleIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { RecentItem } from "@/lib/domain/library";
import type { TranslationKey } from "@/lib/i18n";
import { getTranslator } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

/**
 * The first thing anyone sees: the one room of the page with its lights down.
 *
 * On the left, what a member came to do: look for a title, or be given an idea.
 * Behind and to the right, what actually landed on the server lately, sharp and
 * large, which is why the page looks different in a week where a lot arrived.
 * When the server has something to say, it is one sheet of paper lying on that
 * wall with the messenger sitting on it, since bringing word is its job.
 *
 * The night is a layer behind the content rather than a wrapper around it: the
 * word and the search field stay outside the `dark` class, so by day they are
 * paper under a lamp and after dark they follow the theme like any other sheet.
 *
 * The greeting follows the hour of the machine Umbra runs on. That machine is
 * the media server, sitting in the same house as the people reading this, so it
 * is the right clock to use.
 */
export async function Hero({
  posters,
  children,
}: {
  posters: RecentItem[];
  /** The word of the day. Without one, the wall is the show. */
  children?: ReactNode;
}) {
  const t = await getTranslator();

  return (
    <section data-umbra-hero className="relative isolate overflow-hidden">
      <div className="dark umbra-night absolute inset-0 -z-10" aria-hidden>
        <PosterWall posters={posters} />
      </div>

      <div className="umbra-container grid grid-cols-1 gap-x-16 gap-y-10 pt-44 pb-8 sm:pt-52 sm:pb-12 lg:min-h-[clamp(34rem,calc(100svh-14.5rem),46rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-center lg:py-12">
        <div className="max-w-2xl">
          <div className="dark text-foreground">
            <p className="text-foreground/75 text-base">
              {t(`home.greeting.${partOfDay()}` as TranslationKey)}
            </p>
            <h1 className="mt-2 mb-6 text-[3.25rem] leading-[0.98] text-balance sm:mb-9 sm:text-7xl xl:text-[5.5rem]">
              {t("home.title")}
            </h1>
          </div>

          {/* The field first, the way an app opens on its search, then the way
              in for an evening without an idea. The field opens the one palette
              the page has, in the header: two dialogs meant one shortcut opened
              both. */}
          <div className="flex max-w-xl flex-col items-start gap-4">
            <SearchField />
            <div className="dark">
              <Button
                size="lg"
                className="h-11 rounded-full px-5 text-base"
                render={<Link href="/discover" />}
              >
                <SparkleIcon />
                {t("picker.open")}
              </Button>
            </div>
          </div>
        </div>

        {children ? (
          <div className="relative w-full max-w-md lg:max-w-none">
            <UmbraFigure
              alt={t("brand.alt")}
              preload
              sizes="6rem"
              // Up beside the button on a phone, so it costs the page no height.
              className="relative z-10 -mt-24 mr-5 -mb-1 ml-auto w-16 sm:w-24 lg:mt-0"
            />
            {children}
          </div>
        ) : (
          <UmbraFigure
            alt={t("brand.alt")}
            preload
            sizes="7rem"
            className={cn(
              "absolute right-4 bottom-0 w-16 sm:right-6 sm:w-24",
              "lg:static lg:-mb-12 lg:ml-auto lg:w-28 lg:self-end",
            )}
          />
        )}
      </div>
    </section>
  );
}

/** Four leaning columns of three. */
const COLUMNS = 4;
const WALL = 12;

/**
 * The latest arrivals, as a tilted plane that comes out of the dark.
 *
 * Nothing here says anything the rail below does not say with a name and a
 * link, so it is a picture: no alternative text, no target. A young library
 * goes round again rather than leaving a hole in the wall.
 */
function PosterWall({ posters }: { posters: RecentItem[] }) {
  const pool = posters.flatMap((item) =>
    item.posterUrl ? [item.posterUrl] : [],
  );
  const wall =
    pool.length === 0
      ? []
      : Array.from({ length: WALL }, (_, index) => pool[index % pool.length]);

  return (
    <>
      <div className="absolute top-0 right-0 h-[24rem] w-full overflow-hidden sm:h-[30rem] lg:h-full lg:w-[72%]">
        <div className="absolute -top-28 left-1/2 flex w-[44rem] -translate-x-1/2 -rotate-8 gap-3 sm:-top-40 sm:w-[60rem] sm:gap-4 lg:-top-44 lg:left-[2%] lg:w-[max(56rem,74vw)] lg:translate-x-0 lg:gap-5">
          {Array.from({ length: COLUMNS }, (_, column) => (
            <div
              key={column}
              className={cn(
                "flex flex-1 flex-col gap-3 sm:gap-4 lg:gap-5",
                column % 2 === 1 && "-mt-24 lg:-mt-36",
              )}
            >
              {wall
                .filter((_, index) => index % COLUMNS === column)
                .map((src, row) => (
                  <div
                    key={row}
                    className="relative aspect-[2/3] overflow-hidden rounded-lg lg:rounded-xl"
                  >
                    <Image
                      src={src}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 18vw, (min-width: 640px) 15rem, 11rem"
                      // The tops of the wall are the first picture of the site.
                      loading={row < 2 ? "eager" : "lazy"}
                      className="object-cover"
                    />
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>

      {/* The dark comes in from the side the question stands on and from the
          foot; on a phone the question is under the picture, so only the foot
          closes, sooner. */}
      <div className="from-background via-background/85 absolute inset-x-0 top-0 h-[24rem] bg-linear-to-t from-25% via-52% to-transparent sm:h-[30rem] lg:hidden" />
      <div className="from-background via-background/75 absolute inset-0 hidden bg-linear-to-r from-28% via-44% to-transparent to-68% lg:block" />
      <div className="from-background absolute inset-x-0 bottom-0 hidden h-2/5 bg-linear-to-t to-transparent lg:block" />
      <div className="umbra-glow absolute inset-0 mix-blend-screen" />
      <div className="umbra-grain absolute inset-0 opacity-30" />
    </>
  );
}

function partOfDay(): "morning" | "afternoon" | "evening" | "night" {
  const hour = new Date().getHours();
  if (hour < 6) return "night";
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  if (hour < 23) return "evening";
  return "night";
}
