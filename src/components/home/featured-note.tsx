import Link from "next/link";

import { AnnouncementReactions } from "@/components/announcement-reactions";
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
import { cn } from "@/lib/utils";

/**
 * The note the staff pinned to the front of the home page.
 *
 * It stands in the opening of the page, beside the search, because the notes
 * members missed were the ones that mattered most, the fundraiser above all.
 * On screen without a scroll, and still a card rather than a wall: the text is
 * cut short, since the title opens the whole note.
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
      className="bg-card ring-foreground/10 overflow-hidden rounded-2xl ring-1"
    >
      {image ? (
        <NoteImage
          image={image}
          eager
          className="h-28 w-full object-cover sm:h-36"
        />
      ) : null}

      <div className="space-y-4 p-5">
        <Link
          href={`/news#${announcement.id}`}
          className="group focus-visible:ring-ring/50 block space-y-1.5 rounded-md outline-none focus-visible:ring-3"
        >
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <PinIcon className="size-3.5" aria-hidden />
            {t("news.featured")}
            <span aria-hidden>·</span>
            {t(`news.category.${announcement.category}` as TranslationKey)}
          </p>
          <h2
            id="featured-note-title"
            className="text-xl leading-tight font-semibold tracking-tight text-balance group-hover:underline"
          >
            {announcement.title}
          </h2>
          {/* A teaser stops mid-sentence, so the marks come off first, the
              way the home card does it. */}
          <p className="text-muted-foreground line-clamp-2 text-sm sm:line-clamp-3">
            {plainText(announcement.content)}
          </p>
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-2">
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
                }),
                "max-w-full",
              )}
            >
              <span className="truncate">{linkLabel(announcement, t)}</span>
              <ExternalLinkIcon data-icon="inline-end" />
            </a>
          ) : (
            <Link
              href={`/news#${announcement.id}`}
              className={buttonVariants({ variant: "outline" })}
            >
              {t("news.readMore")}
            </Link>
          )}
          <AnnouncementReactions
            announcementId={announcement.id}
            reactions={announcement.reactions}
          />
        </div>
        {funding ? <FundingNotice t={t} /> : null}
      </div>
    </article>
  );
}
