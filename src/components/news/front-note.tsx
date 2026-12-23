import type { ReactNode } from "react";

import {
  FundingNotice,
  NoteEmbed,
  NoteImage,
  NoteLink,
  RecapCover,
} from "@/components/announcement-parts";
import { AnnouncementReactions } from "@/components/announcement-reactions";
import { Markdown } from "@/components/markdown";
import { PollOutcome } from "@/components/news/poll-outcome";
import type { AnnouncementView } from "@/lib/domain/announcements";
import { formatDate } from "@/lib/format";
import type { Locale, TranslationKey, Translator } from "@/lib/i18n";
import { splitFront } from "@/lib/note-text";
import { bindPunctuation } from "@/lib/typography";
import { cn } from "@/lib/utils";

/**
 * The note everybody should know about, whole, on one black sheet.
 *
 * The title and its button come first and the picture, or the question the note
 * asks, stands beside them. With neither, the words take that place, so the
 * sheet never has an empty half. A long body carries on at the foot of the same
 * sheet rather than somewhere else on the page.
 */
export function FrontNote({
  announcement,
  question = null,
  t,
  locale,
}: {
  announcement: AnnouncementView;
  /** The open question this note carries, ready to be answered in place. */
  question?: ReactNode;
  t: Translator;
  locale: Locale;
}) {
  const { over, below } = splitFront(announcement.content);
  const { image, poll, recap } = announcement;
  const outcome = poll?.closed ? poll : null;
  const tall = image ? image.height > image.width * 0.95 : false;
  const cover = image || recap;
  const beside = cover || question;

  const words = (
    <>
      {over ? (
        <Markdown
          content={over}
          className="max-w-[56ch] text-lg leading-relaxed text-pretty"
        />
      ) : null}
      <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-3">
        <NoteLink announcement={announcement} t={t} />
        <AnnouncementReactions
          announcementId={announcement.id}
          reactions={announcement.reactions}
        />
      </div>
      {announcement.category === "funding" ? (
        <FundingNotice t={t} className="mt-5 max-w-[52ch]" />
      ) : null}
    </>
  );

  return (
    <article className="dark umbra-night umbra-notice overflow-hidden rounded-3xl">
      <div
        className={cn(
          "grid grid-cols-1",
          cover && !tall && "lg:grid-cols-2",
          image && tall && "lg:grid-cols-[minmax(0,1fr)_auto]",
          !beside && "lg:grid-cols-2",
          !cover && question && "lg:grid-cols-2",
        )}
      >
        <div className="px-6 pt-7 pb-6 sm:p-9">
          <p className="text-primary text-base font-medium">
            {t(`news.category.${announcement.category}` as TranslationKey)}
            {announcement.publishedAt ? (
              <time
                dateTime={announcement.publishedAt.toISOString()}
                className="text-muted-foreground ml-3 font-normal"
              >
                {formatDate(announcement.publishedAt, locale, "long")}
              </time>
            ) : null}
          </p>
          <h2 className="umbra-heading-1 mt-2 text-balance">
            {bindPunctuation(announcement.title)}
          </h2>
          {beside ? <div className="mt-4">{words}</div> : null}
        </div>

        {image ? (
          <div
            className={cn(
              "max-lg:order-first",
              !tall && "lg:relative lg:min-h-96",
            )}
          >
            {/* On a desk a wide picture takes the height of the words, never
                the other way round. */}
            <NoteImage
              image={image}
              wide="min(100vw, 45rem)"
              tall={tall ? 0 : 26}
              eager
              className={
                tall
                  ? "max-h-80 object-cover object-top lg:max-h-[36rem] lg:w-auto lg:max-w-[28rem] lg:object-contain"
                  : "max-h-72 object-cover lg:absolute lg:inset-0 lg:h-full lg:max-h-none"
              }
            />
          </div>
        ) : recap ? (
          <RecapCover
            recap={recap}
            className="min-h-64 max-lg:order-first lg:min-h-96"
            stripClassName="lg:[--bleed-l:0]"
          />
        ) : question ? (
          <div className="px-6 pb-7 sm:px-9 sm:pb-9 lg:self-center lg:pt-9 lg:pl-0">
            {question}
          </div>
        ) : (
          <div className="px-6 pb-7 sm:px-9 sm:pb-9 lg:pt-9 lg:pl-0">
            {words}
          </div>
        )}
      </div>

      {below || announcement.embed || outcome || (cover && question) ? (
        <div className="space-y-10 border-t px-6 py-8 sm:mx-9 sm:px-0 sm:py-10">
          {cover && question ? question : null}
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
