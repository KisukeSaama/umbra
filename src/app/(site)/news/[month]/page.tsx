import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/back-link";
import { daysUntil } from "@/components/formatting";
import { NightPicture, Still } from "@/components/night-picture";
import { PollCard } from "@/components/poll-card";
import { Poster } from "@/components/poster";
import {
  LoudScene,
  PhoneScrim,
  QuietScene,
} from "@/components/recap/highlight";
import { PictureStrip } from "@/components/recap/picture-strip";
import { SunArea } from "@/components/sun-area";
import { Trailer } from "@/components/trailer";
import { buttonVariants } from "@/components/ui/button";
import { requireMemberPage } from "@/lib/auth/session";
import { recapOf } from "@/lib/domain/recap";
import type { Translator } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { monthName } from "@/lib/months";
import { backdropUrl } from "@/lib/providers/tmdb";
import {
  stagingOf,
  isMonthKey,
  type RecapFigures,
  type RecapTitle,
} from "@/lib/recap";
import { bindPunctuation } from "@/lib/typography";
import { cn } from "@/lib/utils";

type Props = PageProps<"/news/[month]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { month } = await params;
  if (!isMonthKey(month)) return {};
  const { t, locale } = await getI18n();
  return {
    title: t("recap.title", {
      month: monthName(month, locale, new Date()).month,
    }),
  };
}

/**
 * A month, told as something to scroll through rather than as a report.
 *
 * Loud and quiet take turns: the strip of pictures in the opening, the title everybody
 * watched on black, then a figure and the arrivals on paper, a second black
 * scene, and it winds down to what concerns the reader: what they had asked for
 * and a question that the next month answers. A scene with nothing to say is
 * not there, and the ones around it close up. Nobody is named, and what is said about the reader is
 * said to the reader alone. See `docs/adr/0023-a-monthly-look-back.md`.
 */
export default async function RecapPage({ params }: Props) {
  const account = await requireMemberPage();
  const { month } = await params;
  if (!isMonthKey(month)) notFound();
  const recap = await recapOf(month, account.id);
  if (!recap) notFound();

  const { t, locale } = await getI18n();
  const { figures, poll, yours } = recap;
  const { quiet, loud } = stagingOf(figures.highlights);
  const { month: name } = monthName(month, locale, new Date());

  return (
    <>
      <SunArea edge="slant" className={figures.together ? "z-10" : undefined}>
        <div className="umbra-container pt-5 pb-8 sm:pt-7 lg:flex lg:min-h-[30rem] lg:flex-col lg:pb-[calc(var(--umbra-slant)+3rem)]">
          <BackLink
            fallback="/news"
            className="ml-0 h-11 self-start rounded-xl px-4"
          />
          <div className="mt-6 sm:mt-10 lg:my-auto lg:max-w-[42%]">
            <h1 className="umbra-title-1 text-balance">
              {t("recap.title", { month: name })}
            </h1>
            <p className="mt-4 max-w-[34ch] text-xl leading-snug text-pretty sm:text-2xl sm:leading-snug">
              {t("recap.arrivals", { count: figures.arrivals })}
              {figures.granted > 0
                ? ` ${t("recap.granted", { count: figures.granted })}`
                : null}
            </p>
          </div>
        </div>
        {/* To the edges of the area, whose own slant is what cuts its foot. */}
        <PictureStrip
          pictures={figures.cover}
          eager
          className="aspect-[4/3] w-full sm:aspect-[2/1] lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:w-1/2"
          stripClassName="[--bleed-l:1] [--bleed-r:1] lg:[--bleed-l:0]"
        />
      </SunArea>

      {figures.together ? <Together title={figures.together} t={t} /> : null}

      <div className="umbra-container space-y-16 py-16 sm:space-y-24 sm:py-24">
        {quiet ? <QuietScene highlight={quiet} t={t} locale={locale} /> : null}

        <section aria-labelledby="recap-new">
          <h2 id="recap-new" className="umbra-heading-1">
            {t("recap.new")}
          </h2>
          <Wall titles={figures.titles} />
          {figures.episodes > 0 ? (
            <p className="text-muted-foreground mt-6 text-lg">
              {t("recap.episodes", { count: figures.episodes })}
            </p>
          ) : null}
        </section>
      </div>

      {loud ? <LoudScene highlight={loud} t={t} locale={locale} /> : null}

      <div
        className={cn(
          "umbra-container space-y-16 pb-16 sm:space-y-20 sm:pb-24",
          loud && "pt-12 sm:pt-16",
        )}
      >
        {yours.length > 0 ? (
          <section
            aria-labelledby="recap-yours"
            className="umbra-rise grid items-center gap-x-16 gap-y-8 lg:grid-cols-2"
          >
            <div>
              <h2 id="recap-yours" className="umbra-heading-1 text-balance">
                {t(yours.length > 1 ? "recap.yours" : "recap.yours.one")}
              </h2>
              <p className="mt-3 max-w-[36ch] text-xl leading-snug text-pretty">
                {t(
                  yours.length > 1
                    ? "recap.yours.line"
                    : "recap.yours.line.one",
                )}
              </p>
            </div>
            <ul className="flex flex-wrap gap-3 sm:gap-4 lg:justify-end">
              {yours.slice(0, 8).map((title) => (
                <Tile
                  key={hrefOf(title)}
                  title={title}
                  className="w-24 sm:w-28"
                />
              ))}
            </ul>
          </section>
        ) : null}

        {poll || figures.chosen.length > 0 ? (
          <section className="umbra-rise">
            {figures.chosen.length > 0 ? (
              <p className="mb-6 max-w-[40ch] text-xl leading-snug text-pretty">
                {bindPunctuation(
                  t("recap.chosen", {
                    list: new Intl.ListFormat(locale).format(figures.chosen),
                  }),
                )}
              </p>
            ) : null}
            {poll ? (
              <PollCard poll={poll} daysLeft={daysUntil(poll.endsAt)} wide />
            ) : null}
          </section>
        ) : null}

        <div className="umbra-rise flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
          <p className="umbra-heading-1">{t("recap.end")}</p>
          <Link
            href="/discover"
            className={cn(
              buttonVariants({ size: "lg" }),
              "h-13 rounded-xl px-6 text-base",
            )}
          >
            {t("recap.next")}
          </Link>
        </div>
      </div>
    </>
  );
}

/** The title everybody watched, with the screen to itself. */
function Together({
  title,
  t,
}: {
  title: NonNullable<RecapFigures["together"]>;
  t: Translator;
}) {
  return (
    <section
      aria-labelledby="recap-together"
      className="dark umbra-night umbra-cut-foot relative isolate -mt-(--umbra-slant) overflow-hidden pt-(--umbra-slant) dark:[--background:var(--card)]!"
    >
      <NightPicture>
        <Still
          backdropUrl={backdropUrl(title.backdropPath)}
          posterUrl={title.posterUrl}
        />
      </NightPicture>
      <PhoneScrim />
      <div className="umbra-container relative flex min-h-[34rem] flex-col justify-end pt-14 pb-[calc(var(--umbra-slant)+3.5rem)] sm:pt-20 sm:pb-[calc(var(--umbra-slant)+5rem)] lg:justify-center">
        <div className="umbra-rise">
          <p className="text-primary text-lg font-medium">
            {t("recap.together")}
          </p>
          <h2
            id="recap-together"
            className="umbra-title-2 mt-2 max-w-[18ch] text-balance"
          >
            {bindPunctuation(title.title)}
          </h2>
          <p className="mt-4 max-w-[34ch] text-xl leading-snug text-pretty">
            {t("recap.viewers", { count: title.viewers })}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            {title.trailer ? (
              <Trailer
                id={title.trailer}
                title={title.title}
                variant="default"
              />
            ) : null}
            <Link
              href={hrefOf(title)}
              className={cn(
                buttonVariants({ size: "lg", variant: "ghost" }),
                "h-13 rounded-xl px-6 text-base",
              )}
            >
              {t("recap.titlePage")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Wall({ titles }: { titles: RecapTitle[] }) {
  return (
    <ul className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-5 sm:gap-5">
      {titles.map((title) => (
        <Tile key={hrefOf(title)} title={title} className="umbra-rise" />
      ))}
    </ul>
  );
}

function Tile({ title, className }: { title: RecapTitle; className?: string }) {
  return (
    <li className={className}>
      <Link
        href={hrefOf(title)}
        title={title.title}
        className="group focus-visible:outline-ring block rounded-lg outline-2 outline-offset-2 outline-transparent"
      >
        <Poster src={title.posterUrl} alt={title.title} />
      </Link>
    </li>
  );
}

const hrefOf = (title: RecapTitle) =>
  `/title/${title.kind}/${title.providerId}`;
