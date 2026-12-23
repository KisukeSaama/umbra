import Link from "@/components/link";
import type { ReactNode } from "react";

import { UmbraFigure } from "@/components/brand";
import { SearchField } from "@/components/command-palette";
import { SparkleIcon } from "@/components/icons";
import { SunArea } from "@/components/sun-area";
import { Button } from "@/components/ui/button";
import type { TranslationKey } from "@/lib/i18n";
import { useTranslator } from "@/lib/i18n/client";

/**
 * The front door: a greeting, the search, then the news and one's own requests.
 *
 * Those two are not under the opening, they are in it: they stand across the
 * edge of the area, and the dog sits on them. What a member comes back for is
 * on the first screen, and nobody scrolls past a slogan to reach it.
 *
 * The greeting follows the hour of the machine Umbra runs on. That machine is
 * the media server, sitting in the same house as the people reading this, so it
 * is the right clock to use.
 */
export function Hero({
  children,
}: {
  /** What stands across the edge. */
  children: ReactNode;
}) {
  const t = useTranslator();

  return (
    <div className="relative">
      <SunArea edge="covered">
        <div className="umbra-container grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 pt-3 pb-[calc(var(--umbra-slant)+9rem)] sm:pt-5">
          <h1 className="umbra-title-1 self-start pt-7 pb-4 sm:pt-9">
            {t(`home.greeting.${partOfDay()}` as TranslationKey)}
          </h1>
          <UmbraFigure
            alt={t("brand.alt")}
            preload
            sizes="(min-width: 1024px) 14rem, 6rem"
            className="-mb-1 w-24 self-end sm:w-32 lg:row-span-2 lg:mr-10 lg:-mb-2 lg:w-52"
          />
          <div className="col-span-2 flex flex-col items-start gap-2.5 pb-5 md:flex-row md:items-center lg:col-span-1 lg:pb-7">
            <div className="w-full min-w-0 md:max-w-2xl md:flex-1">
              <SearchField />
            </div>
            <Button
              variant="ghost"
              size="lg"
              className="bg-card hover:bg-secondary h-13 shrink-0 rounded-xl px-4 text-sm"
              render={<Link href="/discover" />}
            >
              <SparkleIcon />
              {t("picker.open")}
            </Button>
          </div>
        </div>
      </SunArea>

      <div className="umbra-container relative z-10 -mt-[calc(var(--umbra-slant)+9rem)]">
        {children}
      </div>
    </div>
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
