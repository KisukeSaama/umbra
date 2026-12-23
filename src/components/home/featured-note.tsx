import Link from "next/link";

import {
  FundingNotice,
  linkLabel,
  NoteImage,
} from "@/components/announcement-parts";
import { ExternalLinkIcon, PinIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import type { AnnouncementView } from "@/lib/domain/announcements";
import type { TranslationKey } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { plainText } from "@/lib/markdown";
import { bindPunctuation } from "@/lib/typography";
import { cn } from "@/lib/utils";

/**
 * The note the staff pinned to the front of the home page.
 *
 * One dark sheet right under the opening, the width of the page: what it says
 * on the left, the one thing to press on the right. The notes members missed
 * were the ones that mattered most, the fundraiser above all, and nothing else
 * on the page is dark this high up. The rest of the note, its thumbs included,
 * is behind its title.
 *
 * A fundraiser is laid out for the one thing it asks: what the money is for,
 * a button to the page where it happens, and the fixed line saying that taking
 * part is voluntary. Nothing else about money appears, here or anywhere.
 */
export async function FeaturedNote({
  announcement,
}: {
  announcement: AnnouncementView;
}) {
  const { t } = await getI18n();
  const image = announcement.image;

  return (
    <article
      aria-labelledby="featured-note-title"
      className="dark umbra-night dark:bg-card! flex flex-col overflow-hidden rounded-3xl sm:flex-row"
    >
      {image ? (
        <NoteImage
          image={image}
          eager
          className="h-36 w-full shrink-0 object-cover sm:h-auto sm:w-56 lg:w-72"
        />
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-center lg:gap-12 lg:px-10">
        <Link
          href={`/news#${announcement.id}`}
          className="group focus-visible:ring-ring/50 block min-w-0 flex-1 rounded-md outline-none focus-visible:ring-3"
        >
          <p className="text-primary flex items-center gap-1.5 text-sm font-medium">
            <PinIcon className="size-4" aria-hidden />
            {t(`news.category.${announcement.category}` as TranslationKey)}
          </p>
          <h2
            id="featured-note-title"
            className="font-heading mt-2 text-3xl leading-[1.05] text-balance group-hover:underline sm:text-[2.5rem]"
          >
            {bindPunctuation(announcement.title)}
          </h2>
          {/* A teaser stops mid-sentence, so the marks come off first. */}
          <p className="text-foreground/80 mt-3 line-clamp-2 max-w-[62ch] text-base text-pretty">
            {bindPunctuation(plainText(announcement.content))}
          </p>
        </Link>

        <div className="shrink-0 space-y-3 lg:max-w-64">
          {announcement.link ? (
            <a
              href={announcement.link.url}
              target="_blank"
              rel="noreferrer noopener"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-13 max-w-full rounded-xl px-6 text-base",
              )}
            >
              <span className="truncate">{linkLabel(announcement, t)}</span>
              <ExternalLinkIcon data-icon="inline-end" />
            </a>
          ) : (
            <Link
              href={`/news#${announcement.id}`}
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-13 rounded-xl px-6 text-base",
              )}
            >
              {t("news.readMore")}
            </Link>
          )}
          {announcement.category === "funding" ? <FundingNotice t={t} /> : null}
        </div>
      </div>
    </article>
  );
}
