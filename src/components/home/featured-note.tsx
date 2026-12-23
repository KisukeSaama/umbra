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
 * It stands in the opening of the page, beside the search, because the notes
 * members missed were the ones that mattered most, the fundraiser above all.
 * It brings a message and no more: a headline, two lines, one thing to press.
 * The rest of the note, its thumbs included, is behind its title.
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
  const funding = announcement.category === "funding";
  const image = announcement.image;

  return (
    <article
      aria-labelledby="featured-note-title"
      className="bg-card text-card-foreground ring-foreground/10 overflow-hidden rounded-2xl shadow-lg ring-1"
    >
      {image ? (
        <NoteImage
          image={image}
          eager
          className="h-24 w-full object-cover sm:h-28"
        />
      ) : null}

      <div className="space-y-5 p-6">
        <Link
          href={`/news#${announcement.id}`}
          className="group focus-visible:ring-ring/50 block rounded-md outline-none focus-visible:ring-3"
        >
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <PinIcon className="size-3.5" aria-hidden />
            {t(`news.category.${announcement.category}` as TranslationKey)}
          </p>
          <h2
            id="featured-note-title"
            className="mt-2 text-2xl leading-tight font-semibold tracking-[-0.02em] text-balance group-hover:underline"
          >
            {bindPunctuation(announcement.title)}
          </h2>
          {/* A teaser stops mid-sentence, so the marks come off first. */}
          <p className="mt-2 line-clamp-2 text-base text-pretty">
            {bindPunctuation(plainText(announcement.content))}
          </p>
        </Link>

        {announcement.link ? (
          <a
            href={announcement.link.url}
            target="_blank"
            rel="noreferrer noopener"
            className={cn(
              buttonVariants({
                // The page already has its lamp, on the way to an idea, so a
                // fundraiser is told apart by weight and not by a second one.
                variant: funding ? "ink" : "outline",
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
        {funding ? <FundingNotice t={t} /> : null}
      </div>
    </article>
  );
}
