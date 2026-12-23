import Link from "@/components/link";
import type { ReactNode } from "react";

import {
  FundingNotice,
  linkLabel,
  NoteImage,
  RecapCover,
} from "@/components/announcement-parts";
import { formatDate } from "@/lib/format";
import { ExternalLinkIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import type { AnnouncementView } from "@/lib/domain/announcements";
import type { TranslationKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { plainText } from "@/lib/markdown";
import { bindPunctuation } from "@/lib/typography";
import { cn } from "@/lib/utils";

/**
 * The note that leads the home page: the one the staff pinned, else the latest.
 *
 * A dark sheet, the only one this high up: what it is about, what it says, and
 * the one thing to press. The notes members missed were the ones that mattered
 * most, the fundraiser above all. The rest of the note, its thumbs included, is
 * behind its title.
 *
 * A fundraiser is laid out for the one thing it asks: what the money is for,
 * a button to the page where it happens, and the fixed line saying that taking
 * part is voluntary. Nothing else about money appears, here or anywhere.
 */
export function FeaturedNote({
  announcement,
  header,
  footer,
}: {
  announcement: AnnouncementView;
  /** The name of the sheet, where the page does not give it one. */
  header?: ReactNode;
  /** What else is going on, under it. */
  footer?: ReactNode;
}) {
  const { t, locale } = useI18n();
  const image = announcement.image;
  // Alone on the sheet, the words take the room a picture or a second line would.
  const alone = !image && !announcement.recap && !footer;
  const action = cn(
    buttonVariants({ size: "lg" }),
    "h-11 max-w-full shrink-0 rounded-xl px-6 text-base",
  );

  return (
    <article
      aria-labelledby="featured-note-title"
      className="dark umbra-night dark:bg-card! flex min-w-0 flex-col overflow-hidden rounded-3xl sm:flex-row"
    >
      {image ? (
        <NoteImage
          image={image}
          wide="14rem"
          tall={22}
          eager
          className="h-36 w-full shrink-0 object-cover sm:h-auto sm:w-48 lg:w-56"
        />
      ) : announcement.recap ? (
        <RecapCover
          recap={announcement.recap}
          single
          className="h-44 w-full shrink-0 sm:h-auto sm:w-56 lg:w-[40%]"
          stripClassName="sm:[--bleed-r:0]"
        />
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col px-5 pt-5 sm:px-7 sm:pt-6">
        {header}
        <Link
          href={`/news#${announcement.id}`}
          className={cn(
            "group focus-visible:ring-ring block min-w-0 rounded-md outline-none focus-visible:ring-3",
            alone && "mt-auto pt-4",
          )}
        >
          <p className="text-primary text-sm font-medium">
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
          <h3
            id="featured-note-title"
            className={cn(
              "mt-1 text-balance group-hover:underline",
              alone ? "umbra-heading-1" : "umbra-heading-2",
            )}
          >
            {bindPunctuation(announcement.title)}
          </h3>
          {/* A teaser stops mid-sentence, so the marks come off first. */}
          <p className="text-foreground/85 mt-1.5 max-w-[62ch] text-base text-pretty line-clamp-2">
            {bindPunctuation(plainText(announcement.content))}
          </p>
        </Link>

        <div className="mt-4 mb-5 flex flex-col items-start gap-x-5 gap-y-3 sm:flex-row sm:items-center">
          {announcement.recap ? (
            <Link href={`/news/${announcement.recap.month}`} className={action}>
              {t("recap.open")}
            </Link>
          ) : announcement.link ? (
            <a
              href={announcement.link.url}
              target="_blank"
              rel="noreferrer noopener"
              className={action}
            >
              <span className="truncate">{linkLabel(announcement, t)}</span>
              <ExternalLinkIcon data-icon="inline-end" />
            </a>
          ) : (
            <Link href={`/news#${announcement.id}`} className={action}>
              {t("news.readMore")}
            </Link>
          )}
          {announcement.category === "funding" ? (
            <FundingNotice t={t} className="max-w-[24rem]" />
          ) : null}
        </div>
        {footer}
      </div>
    </article>
  );
}
