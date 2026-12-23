import Image from "next/image";

import tmdbLogo from "@/assets/tmdb-logo.svg";
import { UmbraFigure } from "@/components/brand";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The black the page ends on: the dog, what each of the two places is for, and
 * whose data this stands on.
 *
 * It cuts in on the slant over paper. A page that is orange down to its foot
 * says `data-umbra-flush`, and the slant then comes up over the orange itself.
 * That page already shows the dog large, so it is not drawn twice.
 */
export async function SiteFooter() {
  const t = await getTranslator();

  return (
    <footer className="dark umbra-night dark:bg-card! umbra-cut-head relative mt-10 sm:mt-14 [main:has([data-umbra-flush])+&]:-mt-(--umbra-slant)">
      <div className="umbra-container grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-6 pt-[calc(var(--umbra-slant)+2.5rem)] sm:gap-x-12">
        <div className="pb-8 sm:pb-10">
          <p className="font-heading text-[1.75rem] leading-[1.08] text-balance whitespace-pre-line sm:text-[2.5rem]">
            {t("footer.plex")}
          </p>
        </div>
        <UmbraFigure
          alt=""
          sizes="11rem"
          className="w-28 sm:w-44 [main:has([data-umbra-flush])+footer_&]:hidden"
        />

        {/*
         * TMDB's terms ask for their approved logo, kept smaller than Umbra's
         * own mark, next to a fixed notice, inside a section named as credits.
         */}
        <section
          aria-labelledby="footer-credits"
          className="border-border text-muted-foreground col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t py-5 text-xs"
        >
          <h2 id="footer-credits" className="font-medium">
            {t("footer.credits")}
          </h2>
          <a
            href="https://www.themoviedb.org"
            target="_blank"
            rel="noopener noreferrer"
            className="focus-visible:ring-ring/50 rounded-sm outline-none focus-visible:ring-3"
          >
            <Image
              src={tmdbLogo}
              alt={t("footer.tmdbLogo")}
              className="h-2.5 w-auto"
            />
          </a>
          <p className="text-pretty">{t("footer.tmdb")}</p>
        </section>
      </div>
    </footer>
  );
}
