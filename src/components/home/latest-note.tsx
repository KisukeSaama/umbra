import Link from "next/link";

import { FundingNotice, linkLabel } from "@/components/announcement-parts";
import { ExternalLinkIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import type { AnnouncementView } from "@/lib/domain/announcements";
import { formatDate } from "@/lib/format";
import type { TranslationKey } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { plainText } from "@/lib/markdown";
import { bindPunctuation } from "@/lib/typography";
import { cn } from "@/lib/utils";

/**
 * The latest announcement, set the way a paper sets its lead: a headline, two
 * lines, and one thing to press. Editorial, never a status page.
 *
 * The thumbs stay with the whole note on the feed: reacting to a headline is
 * reacting to half of what was said.
 */
export async function LatestNote({
  announcement,
}: {
  announcement: AnnouncementView;
}) {
  const { t, locale } = await getI18n();
  const funding = announcement.category === "funding";

  return (
    <article>
      <Link
        href={`/news#${announcement.id}`}
        className="group focus-visible:ring-ring/50 block rounded-md outline-none focus-visible:ring-3"
      >
        <p className="text-muted-foreground text-xs">
          {t(`news.category.${announcement.category}` as TranslationKey)}
          {announcement.publishedAt ? (
            <>
              <span aria-hidden>{" · "}</span>
              <time dateTime={announcement.publishedAt.toISOString()}>
                {formatDate(announcement.publishedAt, locale, "long")}
              </time>
            </>
          ) : null}
        </p>
        <h3 className="mt-3 max-w-[22ch] text-[1.75rem] leading-[1.12] font-semibold tracking-[-0.025em] text-balance group-hover:underline sm:text-4xl lg:text-3xl xl:text-[2.75rem]">
          {bindPunctuation(announcement.title)}
        </h3>
        {/* A teaser is a sentence that stops, so the marks come off here
            rather than being clamped mid-block. */}
        <p className="mt-4 line-clamp-2 max-w-[58ch] text-base leading-relaxed text-pretty">
          {bindPunctuation(plainText(announcement.content))}
        </p>
      </Link>

      <div className="mt-6 space-y-4">
        {/* A note whose whole point is an address elsewhere carries it here
            too, so the home page is not a teaser for one click. */}
        {announcement.link ? (
          <a
            href={announcement.link.url}
            target="_blank"
            rel="noreferrer noopener"
            className={cn(
              buttonVariants({
                // A fundraiser's button is the one thing it asks of the
                // reader, so it takes the lamp.
                variant: funding ? "default" : "outline",
                size: "lg",
              }),
              "max-w-full pointer-coarse:h-11",
            )}
          >
            <span className="truncate">{linkLabel(announcement, t)}</span>
            <ExternalLinkIcon data-icon="inline-end" />
          </a>
        ) : (
          <Link
            href={`/news#${announcement.id}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "pointer-coarse:h-11",
            )}
          >
            {t("news.readMore")}
          </Link>
        )}
        {funding ? <FundingNotice t={t} className="max-w-[52ch]" /> : null}
      </div>
    </article>
  );
}
