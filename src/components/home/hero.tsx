import Link from "next/link";
import type { ReactNode } from "react";

import { UmbraFigure } from "@/components/brand";
import { SearchField } from "@/components/command-palette";
import { SparkleIcon } from "@/components/icons";
import { SunArea } from "@/components/sun-area";
import { Button } from "@/components/ui/button";
import type { TranslationKey } from "@/lib/i18n";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The front door: one orange area, one question, one field, and the dog.
 *
 * No film in it. Posters are what every streaming site opens on, and the ones
 * this library has are the first thing under the fold anyway; the dog in its
 * collar's colour is what no other site has.
 *
 * The word of the day comes right under the slant, still on the first screen:
 * it is news, so it is read after the question and before the posters.
 *
 * The greeting follows the hour of the machine Umbra runs on. That machine is
 * the media server, sitting in the same house as the people reading this, so it
 * is the right clock to use.
 */
export async function Hero({
  children,
}: {
  /** The word of the day, when the staff or a question has one. */
  children?: ReactNode;
}) {
  const t = await getTranslator();

  return (
    <>
      <SunArea>
        <div className="umbra-container relative grid grid-cols-1 lg:min-h-[clamp(30rem,calc(100svh-19rem),40rem)] lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-10">
          <div className="max-w-2xl pt-10 sm:pt-16 lg:self-center lg:pt-6 lg:pb-[calc(var(--umbra-slant)+1rem)]">
            <p className="text-lg font-medium">
              {t(`home.greeting.${partOfDay()}` as TranslationKey)}
            </p>
            <h1 className="mt-2 text-[3.25rem] leading-[0.98] text-balance sm:text-[5rem] xl:text-[6.25rem]">
              {t("home.title")}
            </h1>
            <div className="mt-8 flex max-w-xl flex-col items-start gap-3 sm:mt-10">
              <SearchField />
              <Button
                variant="ghost"
                size="lg"
                className="h-12 rounded-xl px-5 text-base"
                render={<Link href="/discover" />}
              >
                <SparkleIcon />
                {t("picker.open")}
              </Button>
            </div>
          </div>

          <UmbraFigure
            alt={t("brand.alt")}
            preload
            sizes="(min-width: 1024px) 34rem, 15rem"
            className="mt-2 -mr-1 ml-auto w-56 self-end sm:-mt-24 sm:w-72 lg:mt-0 lg:mr-0 lg:w-[clamp(24rem,34vw,33rem)] xl:mr-8"
          />
        </div>
      </SunArea>

      {children ? (
        <div className="umbra-container pt-8 sm:pt-10">{children}</div>
      ) : null}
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
