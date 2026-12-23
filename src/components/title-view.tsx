import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";

import { formatScore } from "@/components/formatting";
import { CutIcon, StarIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Poster } from "@/components/poster";
import { SeasonList } from "@/components/season-list";
import { TitleActions } from "@/components/title-actions";
import { isOnServer } from "@/lib/domain/availability";
import type { TitleDetail } from "@/lib/domain/catalog";
import type { PersonCard } from "@/lib/domain/people";
import { openAsksFor } from "@/lib/domain/reports";
import {
  followedRequestFor,
  lastRemovedAt,
  liveRequestFor,
} from "@/lib/domain/requests";
import { settledAsksFor } from "@/lib/domain/settled";
import { storageOutlook } from "@/lib/domain/storage";
import { formatDate } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { NOTHING_SETTLED } from "@/lib/reports/reasons";
import { cn } from "@/lib/utils";

/**
 * Below this many votes an average is a handful of opinions, not a score, and
 * printing it would read as a verdict it cannot carry.
 */
const SCORE_MIN_VOTES = 20;

/**
 * One title, given the room to be looked at.
 *
 * The picture is the only one in Umbra allowed to fill the width. It hangs
 * behind the top of the page from the header down and dissolves into the page
 * on the side the title is read on and at its foot, so the words always sit on
 * the page's own colour. Under the name comes the answer the member came for,
 * whether it is here, with the one thing to do about it; the synopsis reads
 * after.
 */
export async function TitleView({
  detail,
  leads,
  accountId,
  plex,
}: {
  detail: TitleDetail;
  /** Who signs it: the directors of a film, the creators of a show. */
  leads: PersonCard[];
  /** Who is looking, to tell "you asked for this" from "somebody did". */
  accountId: string;
  /** Where to watch it, when it is here. */
  plex: { web: string; app: string } | null;
}) {
  const { t, locale } = await getI18n();
  const score =
    detail.voteAverage !== null && detail.voteCount >= SCORE_MIN_VOTES
      ? formatScore(detail.voteAverage, locale)
      : null;
  // The number is out of ten either way; the label says whose it is.
  const scoreKey =
    detail.scoreSource === "myanimelist" ? "title.scoreMal" : "title.score";
  const [followed, live] =
    detail.availability === "requested"
      ? await Promise.all([
          followedRequestFor(detail.kind, detail.providerId, accountId),
          liveRequestFor(detail.kind, detail.providerId),
        ])
      : [null, null];
  /*
   * Two things a member about to ask should know, read only when there is an
   * ask to make: that the server is short of room, said where it changes
   * something rather than on every page, and that the title was here before.
   */
  const [storage, removedAt] = isOnServer(detail.availability)
    ? [null, null]
    : await Promise.all([
        storageOutlook(),
        detail.availability === "absent"
          ? lastRemovedAt(detail.kind, detail.providerId)
          : null,
      ]);
  /*
   * What has already been asked about this series, so a season never offers an
   * ask a second time, and what the administration has just answered, which the
   * index will only show at the next scan. Read here rather than in
   * `titleDetail`, because they say what the buttons may do and not what the
   * title is.
   *
   * A re-cut is the whole story under another numbering, so it has no ladder
   * and nothing to ask for: neither is read at all.
   */
  const [openAsks, settled] =
    detail.kind === "tv" && !detail.alternateCut
      ? await Promise.all([
          openAsksFor(detail.kind, detail.providerId),
          settledAsksFor(detail.kind, detail.providerId),
        ])
      : [[], NOTHING_SETTLED];

  return (
    <article className="space-y-6">
      {detail.backdropUrl ? (
        <div
          className="umbra-banner absolute inset-x-0 top-0 -z-10 h-72 overflow-hidden sm:h-[34rem]"
          aria-hidden
        >
          {/* Decoration, so it carries no alternative text: it is a
              background rather than an image with a caption nobody needs. It
              still goes through the optimiser, because a CSS background asks
              every phone for the original the provider stores. */}
          <Image
            src={detail.backdropUrl}
            alt=""
            fill
            sizes="100vw"
            className="object-cover object-top"
          />
        </div>
      ) : null}

      {/* On a phone the poster and the title share a row, the title set at the
          poster's foot the way a film is billed, and everything read at length
          takes the full width underneath. From the small breakpoint the
          poster stands in its own column beside all of it. */}
      <div
        className={cn(
          "relative grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-x-8 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-x-10",
          detail.backdropUrl && "pt-20 sm:pt-28",
        )}
      >
        <div className="sm:row-span-2">
          <Poster
            src={detail.posterUrl}
            alt={detail.title}
            captioned
            sizes="(min-width: 1024px) 17rem, (min-width: 640px) 13rem, 7rem"
          />
        </div>

        <div className="min-w-0 self-end">
          <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-sm">
            {detail.kind === "movie" ? t("common.movie") : t("common.series")}
            {detail.year ? <span>{detail.year}</span> : null}
            {/* The cut sits with the year and the kind, because it is what the
                title is here rather than something the server is late on. */}
            {detail.alternateCut ? (
              <Badge variant="secondary">
                <CutIcon />
                {t("title.cut", { cut: t(`cut.${detail.alternateCut}`) })}
              </Badge>
            ) : null}
          </p>
          {/* The serif has taller ascenders than the line box a size utility
              gives it, so the tops of the capitals are shaved without a
              roomier leading. */}
          <h1 className="text-3xl leading-tight tracking-tight text-balance sm:text-5xl lg:text-6xl">
            {detail.title}
          </h1>
        </div>

        <div className="col-span-2 min-w-0 space-y-4 sm:col-span-1 sm:col-start-2">
          {/* The score and the genres are what a title is worth and what it
              is, read before the synopsis. The star is ink, not ochre: it is
              a fact about the title, not something to act on. */}
          {score || detail.genres.length > 0 ? (
            <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              {score ? (
                <span
                  className="text-foreground inline-flex items-center gap-1 font-medium tabular-nums"
                  title={t(scoreKey, { score })}
                >
                  <StarIcon className="size-3.5" aria-hidden />
                  <span aria-hidden>{score}</span>
                  <span className="sr-only">{t(scoreKey, { score })}</span>
                </span>
              ) : null}
              {score && detail.genres.length > 0 ? (
                <span aria-hidden>·</span>
              ) : null}
              {detail.genres.length > 0 ? (
                <span>
                  {detail.genres.map((genre) => genre.name).join(", ")}
                </span>
              ) : null}
            </p>
          ) : null}

          <TitleActions
            kind={detail.kind}
            providerId={detail.providerId}
            title={detail.title}
            availability={detail.availability}
            followed={followed}
            waiting={live?.waiting ?? 0}
            postponed={live?.status === "postponed"}
            alternateCut={detail.alternateCut}
            crowded={storage?.state === "full"}
            removedOn={removedAt ? formatDate(removedAt, locale) : null}
            plex={plex}
          />

          {leads.length > 0 ? (
            <p className="text-muted-foreground text-sm">
              {t(
                detail.kind === "movie"
                  ? "title.directedBy"
                  : "title.createdBy",
              )}{" "}
              {leads.map((lead, index) => (
                <Fragment key={lead.personId}>
                  {index > 0 ? ", " : null}
                  <Link
                    href={`/person/${lead.personId}`}
                    className="text-foreground focus-visible:ring-ring/50 rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3"
                  >
                    {lead.name}
                  </Link>
                </Fragment>
              ))}
            </p>
          ) : null}

          {detail.originalTitle ? (
            <p className="text-muted-foreground text-sm">
              {detail.originalTitle}
            </p>
          ) : null}

          {detail.overview ? (
            <p className="max-w-prose text-base leading-relaxed">
              {detail.overview}
            </p>
          ) : null}

          {detail.alternateCut ? (
            <p className="text-muted-foreground max-w-prose text-sm leading-relaxed">
              {t("title.cut.note")}
            </p>
          ) : null}
        </div>
      </div>

      {/* A series is never one thing you either have or do not: the answer is
          per season, and then per episode. */}
      {detail.kind === "tv" && !detail.alternateCut ? (
        <SeasonList
          providerId={detail.providerId}
          seasons={detail.seasons}
          availability={detail.availability}
          openAsks={openAsks}
          settled={settled}
        />
      ) : null}
    </article>
  );
}
