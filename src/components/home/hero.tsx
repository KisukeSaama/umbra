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
 * The first thing anyone sees, and it holds both halves of the product.
 *
 * On the left, what a member came to do: look for a title, or be given an idea.
 * On the right, the one thing the server has to say to them today, with the
 * messenger sitting on it, since bringing word is its job. Side by side, the
 * word is seen by everybody and stands in nobody's way: it used to be a second
 * full screen between the search and the first poster. The band is kept short
 * enough for the row under it to show on a laptop.
 *
 * The wall behind is made of the posters that actually landed on the server
 * this week, blurred back until it is weather rather than content, which is why
 * the page feels different in a week where a lot arrived.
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
  /** The word of the day. Without one, the messenger stands on its own. */
  children?: ReactNode;
}) {
  const t = await getTranslator();
  // Six is as many as the wall can show once it is this far out of focus, and
  // the home page is the heaviest one there is: four fewer requests for a
  // picture nobody looks at directly.
  const wall = posters.filter((item) => item.posterUrl).slice(0, 6);

  return (
    <section data-umbra-hero className="relative isolate overflow-hidden">
      {wall.length > 0 ? (
        <div className="umbra-backdrop absolute inset-0 -z-10" aria-hidden>
          {/* Stronger after dark: the wash over it is near black then, and at
              the daytime opacity the wall disappeared into it. */}
          <div className="flex h-full scale-110 gap-2 opacity-45 blur-2xl dark:opacity-70">
            {wall.map((item) => (
              <div key={item.ratingKey} className="relative h-full flex-1">
                <Image
                  src={item.posterUrl as string}
                  alt=""
                  fill
                  sizes="10vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
          <div className="umbra-grain absolute inset-0 opacity-40" />
        </div>
      ) : null}

      <div className="umbra-glow absolute inset-0 -z-10" aria-hidden />

      <div className="umbra-container grid grid-cols-1 gap-x-16 gap-y-4 pt-8 pb-4 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-center lg:pt-10">
        <div className="max-w-2xl">
          <p className="text-muted-foreground text-sm">
            {t(`home.greeting.${partOfDay()}` as TranslationKey)}
          </p>
          <h1 className="mt-1 mb-5 text-4xl leading-[1.05] tracking-tight text-balance sm:mt-2 sm:mb-8 sm:text-6xl xl:text-7xl">
            {t("home.title")}
          </h1>

          {/* The field first, the way an app opens on its search, then the way
              in for an evening without an idea. The field opens the one palette
              the page has, in the header: two dialogs meant one shortcut opened
              both. */}
          <div className="flex flex-col items-start gap-3">
            <SearchField />
            <Button
              size="lg"
              className="rounded-full px-5"
              render={<Link href="/discover" />}
            >
              <SparkleIcon />
              {t("picker.open")}
            </Button>
          </div>
        </div>

        <div className={cn("relative", !children && "hidden lg:block")}>
          <UmbraFigure
            alt={t("brand.alt")}
            preload
            sizes="(min-width: 1024px) 13rem, 5rem"
            className={
              children
                ? // Up beside the button on a phone, so it costs the page no height.
                  "relative z-10 -mt-13 mr-4 -mb-1 ml-auto w-14 sm:mr-8 sm:w-24 lg:mt-0"
                : "mx-auto w-52"
            }
          />
          {children}
        </div>
      </div>
    </section>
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
