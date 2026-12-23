import Image from "next/image";

import tmdbLogo from "@/assets/tmdb-logo.svg";
import { UmbraMark } from "@/components/brand";
import { getTranslator } from "@/lib/i18n/server";

/** The last line of the page: who this is, and whose data it stands on. */
export async function SiteFooter() {
  const t = await getTranslator();

  return (
    <footer className="mt-10 sm:mt-14">
      <div className="umbra-container">
        <div className="border-border/70 text-muted-foreground flex flex-col gap-4 border-t py-6 text-xs lg:flex-row lg:items-center lg:justify-between lg:gap-10">
          <p className="flex items-center gap-2.5 text-pretty">
            <UmbraMark className="size-6" />
            {t("footer.plex")}
          </p>

          {/*
           * TMDB's terms ask for their approved logo, kept smaller than Umbra's
           * own mark, next to a fixed notice, inside a section named as credits.
           */}
          <section
            aria-labelledby="footer-credits"
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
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
      </div>
    </footer>
  );
}
