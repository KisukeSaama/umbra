import Image from "next/image";

import {
  FundingNotice,
  NoteEmbed,
  NoteImage,
  NoteLink,
} from "@/components/announcement-parts";
import { AnnouncementReactions } from "@/components/announcement-reactions";
import { Markdown } from "@/components/markdown";
import { PollOutcome } from "@/components/news/poll-outcome";
import type { AnnouncementView } from "@/lib/domain/announcements";
import type { RecentItem } from "@/lib/domain/library";
import { formatDate } from "@/lib/format";
import type { Locale, TranslationKey, Translator } from "@/lib/i18n";
import { splitFront } from "@/lib/note-text";
import { bindPunctuation } from "@/lib/typography";
import { cn } from "@/lib/utils";

/**
 * The dark the words stand in, over any picture: a staff visual can be a white
 * screenshot, and the title has to hold on that too.
 *
 * Where the room is narrow the picture stands above and the dark rises over its
 * foot; on a wide screen it comes in from the side the words are on, as far as
 * they reach whatever the width, and leaves the rest a picture.
 */
const VEIL =
  "bg-[linear-gradient(to_top,var(--background)_calc(100%-11rem),transparent)] sm:bg-[linear-gradient(to_top,var(--background)_calc(100%-14rem),transparent)] xl:bg-[linear-gradient(to_right,color-mix(in_oklab,var(--background)_90%,transparent)_24rem,color-mix(in_oklab,var(--background)_78%,transparent)_33rem,transparent_54rem)]";

/**
 * The note everybody should know about, in the one dark room of the page.
 *
 * Its picture is the room. Without one, what landed on the server lately hangs
 * on the wall instead, dimmed: the news of a cinema is never an empty box. A
 * long body is never read over a picture, so it carries on underneath, on
 * paper.
 */
export function FrontNote({
  announcement,
  wall,
  t,
  locale,
}: {
  announcement: AnnouncementView;
  wall: RecentItem[];
  t: Translator;
  locale: Locale;
}) {
  const { over, below } = splitFront(announcement.content);
  const { image, poll } = announcement;
  const outcome = poll?.closed ? poll : null;
  const tall = image ? image.height > image.width * 0.95 : false;
  const paper = below || announcement.embed || outcome;

  return (
    <article>
      <div className="dark umbra-night relative isolate -mx-4 flex flex-col justify-end overflow-hidden sm:mx-0 sm:rounded-2xl sm:ring-1 sm:ring-foreground/10 xl:min-h-[37rem]">
        {image ? (
          <Picture image={image} tall={tall} />
        ) : (
          <PosterWall titles={wall} />
        )}

        <div
          className={cn(
            "flex flex-1 flex-col justify-end gap-4 px-5 pt-52 pb-6 sm:px-8 sm:pt-68 sm:pb-8 xl:pt-24",
            tall && "xl:pr-[46%]",
            VEIL,
          )}
        >
          <p className="text-foreground/85 text-sm">
            {t(`news.category.${announcement.category}` as TranslationKey)}
            {announcement.publishedAt ? (
              <>
                <span aria-hidden> · </span>
                <time dateTime={announcement.publishedAt.toISOString()}>
                  {formatDate(announcement.publishedAt, locale, "long")}
                </time>
              </>
            ) : null}
          </p>
          <h2 className="font-heading max-w-[18ch] text-[2.5rem] leading-[1.02] font-normal tracking-[-0.015em] text-balance sm:text-6xl">
            {bindPunctuation(announcement.title)}
          </h2>
          {over ? (
            <Markdown
              content={over}
              className="max-w-[31rem] text-base leading-relaxed text-pretty sm:text-lg sm:leading-relaxed"
            />
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-3">
            <NoteLink announcement={announcement} t={t} />
            <AnnouncementReactions
              announcementId={announcement.id}
              reactions={announcement.reactions}
            />
          </div>
          {announcement.category === "funding" ? (
            <FundingNotice t={t} className="max-w-[31rem]" />
          ) : null}
        </div>
      </div>

      {paper ? (
        <div className="mt-8 space-y-8 sm:px-8">
          {below ? (
            <Markdown
              content={below}
              className="max-w-[62ch] space-y-4 text-lg leading-relaxed text-pretty"
            />
          ) : null}
          <NoteEmbed announcement={announcement} t={t} />
          {outcome ? (
            <PollOutcome poll={outcome} t={t} locale={locale} />
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/**
 * A wide picture fills the room. A tall one, a poster for the fundraiser most
 * of the time, would lose most of itself that way: on a wide screen it stands
 * whole beside the words, in front of its own blur.
 */
function Picture({
  image,
  tall,
}: {
  image: NonNullable<AnnouncementView["image"]>;
  tall: boolean;
}) {
  return (
    <>
      <NoteImage
        image={image}
        eager
        className={cn(
          "absolute inset-x-0 top-0 -z-10 h-80 object-cover sm:h-[26rem] xl:h-full",
          tall && "object-top xl:scale-110 xl:opacity-50 xl:blur-2xl",
        )}
      />
      {tall ? (
        <NoteImage
          image={{ ...image, alt: "" }}
          eager
          className="absolute inset-y-8 right-8 hidden h-[calc(100%-4rem)] w-auto max-w-[40%] rounded-xl bg-transparent object-contain object-right xl:block"
        />
      ) : null}
    </>
  );
}

/** Enough posters to cover the wall whatever the screen. */
const WALL_SIZE = 24;

/** What arrived lately, hung edge to edge and slightly askew, lights low. */
function PosterWall({ titles }: { titles: RecentItem[] }) {
  const posters = titles.flatMap((title) => title.posterUrl ?? []);
  if (posters.length === 0)
    return <div className="umbra-glow absolute inset-0 -z-10" aria-hidden />;

  return (
    <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="grid w-[130%] -translate-x-[8%] -translate-y-[6%] -rotate-6 grid-cols-4 gap-2.5 opacity-85 sm:grid-cols-6 sm:gap-3">
        {Array.from({ length: WALL_SIZE }, (_, index) => (
          <div
            key={index}
            className="relative aspect-[2/3] overflow-hidden rounded-lg"
          >
            <Image
              // A young library has fewer titles than the wall has places, and
              // the step keeps two of the same from hanging side by side.
              src={
                posters[(index + Math.floor(index / 6) * 2) % posters.length]
              }
              alt=""
              fill
              sizes="(min-width: 640px) 12rem, 8rem"
              className="object-cover"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
