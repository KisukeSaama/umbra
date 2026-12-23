import Link from "@/components/link";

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
import { Unfold } from "@/components/news/unfold";
import { ANCHOR } from "@/components/news/your-turn";
import { Poster } from "@/components/poster";
import type { AnnouncementView } from "@/lib/domain/announcements";
import type { JournalMonth, JournalTitle } from "@/lib/domain/journal";
import { dateParts, formatDate } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";
import { monthName } from "@/lib/months";
import { splitLong } from "@/lib/note-text";
import { bindPunctuation } from "@/lib/typography";
import { cn } from "@/lib/utils";

/**
 * One month of the journal: its name, what arrived, what was said.
 *
 * The posters come first because they are what the month looked like. The month
 * at the head of the page hangs them large and the ones under it smaller, so
 * going back in time reads as going back rather than as the same row again.
 */
export function Month({
  month,
  now,
  large = false,
  t,
  locale,
}: {
  month: JournalMonth;
  now: Date;
  large?: boolean;
  t: Translator;
  locale: Locale;
}) {
  const { month: name, year } = monthName(month.key, locale, now);
  const heading = `month-${month.key}`;

  return (
    <section
      aria-labelledby={heading}
      className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-x-12"
    >
      <div className="mb-5 flex items-baseline justify-between gap-4 lg:mb-0 lg:block">
        <h2 id={heading} className="umbra-heading-1">
          {name}
          {year ? (
            <span className="text-muted-foreground text-2xl lg:mt-2 lg:block">
              {" "}
              {year}
            </span>
          ) : null}
        </h2>
        {month.arrivals ? (
          <p className="text-muted-foreground text-base tabular-nums lg:mt-3">
            {t("news.arrivals", { count: month.arrivals })}
          </p>
        ) : null}
      </div>

      <div className="min-w-0">
        {month.titles.length > 0 ? (
          <Strip titles={month.titles} large={large} />
        ) : null}
        {month.notes.length > 0 ? (
          <ol
            className={cn(
              "divide-foreground/10 divide-y",
              month.titles.length > 0 && "mt-10",
            )}
          >
            {month.notes.map((note) => (
              <li
                key={note.id}
                id={note.id}
                className={cn("group/entry", ANCHOR)}
              >
                <Entry note={note} t={t} locale={locale} />
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    </section>
  );
}

/** Pictures alone: the title is read aloud, and one tap away for the rest. */
function Strip({ titles, large }: { titles: JournalTitle[]; large: boolean }) {
  return (
    <ul className="umbra-rail -mx-4 flex gap-2.5 overflow-x-auto px-4 py-1 sm:mx-0 sm:gap-3 sm:px-0">
      {titles.map((title) => (
        <li
          key={`${title.kind}:${title.providerId}`}
          className={cn(
            "shrink-0",
            large
              ? "w-24 lg:w-auto lg:max-w-32 lg:flex-1 lg:shrink"
              : "w-16 sm:w-22",
          )}
        >
          <Link
            href={`/title/${title.kind}/${title.providerId}`}
            title={title.title}
            className="group focus-visible:outline-ring block rounded-lg outline-2 outline-offset-1 outline-transparent"
          >
            <Poster
              src={title.posterUrl}
              alt={title.title}
              sizes={large ? "8rem" : "5.5rem"}
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * A note once it is no longer the news: the day, what was said, and beside it
 * whatever it carried. A question still open is answered at the top of the
 * page, so the note only points there.
 */
function Entry({
  note,
  t,
  locale,
}: {
  note: AnnouncementView;
  t: Translator;
  locale: Locale;
}) {
  const { lead, rest } = splitLong(note.content);
  const { poll, image, recap } = note;
  const body = "max-w-[62ch] space-y-4 text-base leading-relaxed text-pretty";
  const aside = image || recap || poll?.closed;
  const awaits = poll && !poll.closed && !poll.votedOptionId ? poll : null;

  return (
    <article className="grid gap-y-1 py-9 group-first/entry:pt-0 sm:grid-cols-[5rem_minmax(0,1fr)] sm:py-12 sm:group-first/entry:pt-0">
      {note.publishedAt ? (
        <time
          dateTime={note.publishedAt.toISOString()}
          aria-label={formatDate(note.publishedAt, locale, "long")}
          className="umbra-figure umbra-figure-2 text-primary"
        >
          {dateParts(note.publishedAt, locale).day}
        </time>
      ) : (
        <span />
      )}

      <div
        className={cn(
          "min-w-0",
          aside &&
            "grid gap-x-12 gap-y-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start",
        )}
      >
        {/* The thumbs stand at the end of the title where there is room, and
            under the note on a phone. */}
        <div className="grid min-w-0 gap-x-6 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <h3 className="umbra-heading-2 text-balance">
              {bindPunctuation(note.title)}
            </h3>
            <div className="mt-3">
              {rest ? (
                <Unfold
                  lead={<Markdown content={lead} className={body} />}
                  rest={<Markdown content={rest} className={body} />}
                />
              ) : (
                <Markdown content={lead} className={body} />
              )}
            </div>
            {note.embed ? (
              <div className="mt-6">
                <NoteEmbed announcement={note} t={t} />
              </div>
            ) : null}
            {note.category === "funding" ? (
              <FundingNotice t={t} className="mt-4 max-w-[62ch]" />
            ) : null}
            {note.link || recap || awaits ? (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <NoteLink announcement={note} t={t} variant="outline" />
                {awaits ? (
                  <Link
                    href={`/news#${awaits.id}`}
                    className="focus-visible:ring-ring inline-flex min-h-11 items-center rounded-md text-base font-medium underline underline-offset-4 outline-none focus-visible:ring-3"
                  >
                    {t("poll.goTo")}
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="mt-2 -ml-2.5 sm:-mt-0.5 sm:ml-0">
            <AnnouncementReactions
              announcementId={note.id}
              reactions={note.reactions}
            />
          </div>
        </div>

        {aside ? (
          <div className="space-y-6">
            {image ? (
              <NoteImage
                image={image}
                wide="min(100vw, 40rem)"
                className="max-h-96 rounded-2xl object-cover"
              />
            ) : recap ? (
              <RecapCover
                recap={recap}
                className="aspect-[3/2] w-full rounded-2xl"
              />
            ) : null}
            {poll?.closed ? (
              <PollOutcome
                poll={poll}
                t={t}
                locale={locale}
                className={ANCHOR}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
