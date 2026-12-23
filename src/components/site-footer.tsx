import Image from "@/components/image";

import tmdbLogo from "@/assets/tmdb-logo.svg";
import { UmbraFigure } from "@/components/brand";
import { useTranslator } from "@/lib/i18n/client";

/**
 * The black the page ends on: the dog, what each of the two places is for, and
 * whose data this stands on.
 *
 * It cuts in on the slant over paper. A page that is one area down to its foot
 * says `data-umbra-flush`, and the slant then comes up over the area itself.
 * That page already shows the dog large, so it is not drawn twice.
 *
 * On a phone the tab bar floats over the foot of the page, so the black runs on
 * under it by the height of the bar, which is zero everywhere else.
 */
export function SiteFooter() {
  const t = useTranslator();

  return (
    <footer className="dark umbra-night umbra-sky dark:bg-card! umbra-cut-head relative isolate mt-10 pb-(--umbra-tabbar) sm:mt-14 [main:has([data-umbra-flush])+&]:-mt-(--umbra-slant)">
      <div className="umbra-container grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-6 pt-[calc(var(--umbra-slant)+2.5rem)] sm:gap-x-12">
        <div className="pb-8 sm:pb-10">
          <p className="umbra-title-3 text-balance whitespace-pre-line">
            {t("footer.plex")}
          </p>
        </div>
        <UmbraFigure
          pose="sleep"
          alt=""
          sizes="(min-width: 640px) 16rem, 9rem"
          className="w-36 sm:w-64 [main:has([data-umbra-flush])+footer_&]:hidden"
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
            className="focus-visible:ring-ring -mx-2 -my-2 inline-flex rounded-sm px-2 py-2 outline-none focus-visible:ring-3 pointer-coarse:-my-4 pointer-coarse:py-4"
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
