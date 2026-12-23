import Image from "@/components/image";
import Link from "@/components/link";

import { ExternalLinkIcon, HandHeartIcon } from "@/components/icons";
import { PictureStrip } from "@/components/recap/picture-strip";
import { buttonVariants } from "@/components/ui/button";
import type { EmbedRatio } from "@/lib/announcements";
import type {
  AnnouncementRecap,
  AnnouncementImage,
  AnnouncementView,
} from "@/lib/domain/announcements";
import type { Translator } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * The pieces a note is set from wherever it appears: the feed, the home card
 * and the featured card on the home page.
 */

/**
 * The note's visual.
 *
 * Served by Umbra to signed-in readers, so the image optimiser, which fetches
 * on its own without the reader's session, is skipped: the file is already
 * the size and format Umbra chose when it was uploaded. The width and height
 * come from that file, so the space is held before the picture arrives.
 */
export function NoteImage({
  image,
  className,
  wide,
  tall = 0,
  eager = false,
}: {
  image: AnnouncementImage;
  className?: string;
  /** The width of its place, as `sizes` takes it. */
  wide: string;
  /** The height of its place in rem, where it fills one and is cropped: a wide
      picture is then drawn wider than what is seen of it. */
  tall?: number;
  /** The first thing on the screen, rather than something scrolled to. */
  eager?: boolean;
}) {
  return (
    <Image
      src={image.url}
      alt={image.alt}
      width={image.width}
      height={image.height}
      sizes={`max(${wide}, ${((tall * image.width) / image.height).toFixed(1)}rem)`}
      loading={eager ? "eager" : "lazy"}
      className={cn("bg-muted h-auto w-full", className)}
    />
  );
}

/**
 * What a look back is announced with, in the place of a visual (ADR 0023): the
 * pictures of its month, filling the place to its edges.
 */
export function RecapCover({
  recap,
  single = false,
  className,
  stripClassName,
}: {
  recap: AnnouncementRecap;
  /** One still, where the place is too narrow to be cut in three. */
  single?: boolean;
  className?: string;
  /** Where it runs off the edge, and where its slant is seen: both by default. */
  stripClassName?: string;
}) {
  return (
    <PictureStrip
      pictures={
        single && recap.lead ? [recap.lead] : recap.pictures.slice(0, 3)
      }
      className={className}
      stripClassName={cn("[--bleed-l:1] [--bleed-r:1]", stripClassName)}
    />
  );
}

/** What the button of a note's link says, a fundraiser's being never blank. */
export function linkLabel(announcement: AnnouncementView, t: Translator) {
  if (announcement.link?.label) return announcement.link.label;
  return announcement.category === "funding"
    ? t("news.funding.cta")
    : t("news.openLink");
}

/** The way out of a note, as a button: the one thing it asks of its reader. */
export function NoteLink({
  announcement,
  t,
  variant = "default",
  className,
}: {
  announcement: AnnouncementView;
  t: Translator;
  variant?: "default" | "ink" | "outline";
  className?: string;
}) {
  // The look back is a page of Umbra's own, and the thing to press is it.
  if (announcement.recap)
    return (
      <Link
        href={`/news/${announcement.recap.month}`}
        className={cn(
          buttonVariants({ variant, size: "lg" }),
          "h-13 max-w-full rounded-xl px-6 text-base",
          className,
        )}
      >
        {t("recap.open")}
      </Link>
    );
  if (!announcement.link) return null;
  return (
    <a
      href={announcement.link.url}
      target="_blank"
      rel="noreferrer noopener"
      className={cn(
        buttonVariants({ variant, size: "lg" }),
        "h-13 max-w-full rounded-xl px-6 text-base",
        className,
      )}
    >
      <span className="truncate">{linkLabel(announcement, t)}</span>
      <ExternalLinkIcon data-icon="inline-end" />
    </a>
  );
}

const EMBED_RATIO_CLASSES: Record<EmbedRatio, string> = {
  wide: "aspect-video",
  square: "aspect-square max-w-xl",
  tall: "aspect-[3/4] max-w-xl",
};

/**
 * The page a note sets inside itself (ADR 0018).
 *
 * Sandboxed, so it can run and open a window of its own but never navigate
 * this one, and sent no referrer, so its host does not learn which note it sat
 * in. Loaded lazily: an older note far down the page costs nothing until it is
 * scrolled to.
 */
export function NoteEmbed({
  announcement,
  t,
}: {
  announcement: AnnouncementView;
  t: Translator;
}) {
  if (!announcement.embed) return null;
  return (
    <div
      className={cn(
        "bg-muted ring-foreground/10 w-full max-w-3xl overflow-hidden rounded-xl ring-1",
        EMBED_RATIO_CLASSES[announcement.embed.ratio],
      )}
    >
      <iframe
        src={announcement.embed.url}
        title={announcement.embed.title ?? t("news.embed")}
        className="size-full border-0"
        loading="lazy"
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-presentation"
        allow="fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
      />
    </div>
  );
}

/**
 * The line every fundraiser carries, whatever its note says.
 *
 * Fixed rather than written by the staff, so no wording of the day can make
 * taking part sound like the price of being here: there is no amount, no
 * target and no list of who gave anywhere in Umbra, and this sentence is the
 * one thing it says about the money (see `docs/adr/0010-no-funding-goal.md`).
 */
export function FundingNotice({
  t,
  className,
}: {
  t: Translator;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-muted-foreground flex items-start gap-2 text-sm",
        className,
      )}
    >
      <HandHeartIcon className="mt-0.5" aria-hidden />
      <span>{t("news.funding.voluntary")}</span>
    </p>
  );
}
