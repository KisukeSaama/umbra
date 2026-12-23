import Link from "next/link";
import { Fragment } from "react";

import { formatScore } from "@/components/formatting";
import { CutIcon, StarIcon } from "@/components/icons";
import { NightPicture, Still } from "@/components/night-picture";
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
import { formatDate, formatRuntime } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { Badge } from "@/components/ui/badge";
import { bindPunctuation } from "@/lib/typography";
import { cn } from "@/lib/utils";

/**
 * Below this many votes an average is a handful of opinions, not a score, and
 * printing it would read as a verdict it cannot carry.
 */
const SCORE_MIN_VOTES = 20;

/**
 * One title, given the room to be looked at.
 *
 * The room has its lights down: the picture fills it, and the words stand at
 * its foot on the side the picture dissolves into. Under the name comes the
 * answer the member came for, whether it is here, with the one thing to do
 * about it; the synopsis reads after. The poster is there on a wide screen,
 * where it is what the member recognised on the shelf they came from; a phone
 * gives its width to the picture, and falls back on the poster without one.
 */
export async function TitleView({
  detail,
  leads,
  accountId,
  plex,
  back,
}: {
  detail: TitleDetail;
  /** Who signs it: the directors of a film, the creators of a show. */
  leads: PersonCard[];
  /** Who is looking, to tell "you asked for this" from "somebody did". */
  accountId: string;
  /** Where to watch it, when it is here. */
  plex: { web: string; app: string } | null;
  /** The way out, drawn over the picture. */
  back: React.ReactNode;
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
  const facts = [
    detail.kind === "movie" ? t("common.movie") : t("common.series"),
    detail.year,
    detail.kind === "movie" && detail.runtime
      ? formatRuntime(detail.runtime)
      : null,
    detail.genres.map((genre) => genre.name).join(", "),
  ].filter(Boolean);

  return (
    <article className="dark umbra-night relative">
      <NightPicture className="[--words:16rem]">
        <Still
          backdropUrl={detail.backdropUrl}
          posterUrl={detail.posterUrl}
          preload
        />
      </NightPicture>

      <div className="umbra-container relative flex min-h-[34rem] flex-col justify-between gap-10 pt-5 pb-10 sm:pt-7 sm:pb-14 lg:min-h-[min(48rem,calc(100svh-7rem))]">
        {back}

        <div className="flex items-end gap-12">
          <div className="hidden w-60 shrink-0 lg:block">
            <Poster
              src={detail.posterUrl}
              alt={detail.title}
              captioned
              sizes="15rem"
            />
          </div>

          <div
            className={cn(
              "min-w-0 flex-1",
              // What is seen of the picture on a phone before the words begin.
              detail.backdropUrl && "pt-44 sm:pt-52 lg:pt-0",
            )}
          >
            {detail.backdropUrl || !detail.posterUrl ? null : (
              <div className="mb-6 w-36 lg:hidden">
                <Poster
                  src={detail.posterUrl}
                  alt={detail.title}
                  captioned
                  sizes="9rem"
                />
              </div>
            )}
            <h1
              className={cn(
                "max-w-[52rem] pb-[0.1em] text-balance",
                detail.title.length > 26
                  ? "text-[2.5rem] sm:text-[3.5rem] lg:text-[4.25rem]"
                  : "text-[3.25rem] sm:text-[4.5rem] lg:text-[6rem]",
                "leading-[0.98]",
              )}
            >
              {bindPunctuation(detail.title)}
            </h1>
            {detail.originalTitle ? (
              <p className="text-muted-foreground mt-1 text-base">
                {detail.originalTitle}
              </p>
            ) : null}

            {/* The score and the genres are what a title is worth and what it
                is, read before the synopsis. The star is ink, not ochre: it is
                a fact about the title, not something to act on. */}
            <p className="text-muted-foreground mt-3 text-sm tabular-nums sm:text-base">
              {score ? (
                <span
                  className="text-foreground mr-2.5 inline-flex items-center gap-1 font-medium"
                  title={t(scoreKey, { score })}
                >
                  <StarIcon className="size-3.5" aria-hidden />
                  <span aria-hidden>{score}</span>
                  <span className="sr-only">{t(scoreKey, { score })}</span>
                </span>
              ) : null}
              <span>{facts.join(" · ")}</span>
              {/* The cut sits with the year and the kind, because it is what
                  the title is here rather than something that is late. */}
              {detail.alternateCut ? (
                <Badge variant="secondary" className="ml-2.5">
                  <CutIcon />
                  {t("title.cut", { cut: t(`cut.${detail.alternateCut}`) })}
                </Badge>
              ) : null}
            </p>

            <div className="mt-6">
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
            </div>

            {detail.overview ? (
              <p className="mt-7 max-w-[62ch] text-base leading-relaxed text-pretty lg:text-[1.0625rem]">
                {detail.overview}
              </p>
            ) : null}
            {detail.alternateCut ? (
              <p className="text-muted-foreground mt-4 max-w-[62ch] text-sm leading-relaxed">
                {t("title.cut.note")}
              </p>
            ) : null}
            {leads.length > 0 ? (
              <p className="text-muted-foreground mt-4 text-sm">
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
                      className="text-foreground focus-visible:ring-ring/50 rounded-sm py-2 font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3"
                    >
                      {lead.name}
                    </Link>
                  </Fragment>
                ))}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

/**
 * The seasons of a series, on the paper under its picture.
 *
 * A series is never one thing you either have or do not: the answer is per
 * season, and then per episode. A re-cut is the whole story under another
 * numbering, so it has no ladder and nothing to ask for.
 *
 * What has already been asked is read here, so a season never offers an ask a
 * second time, and so is what the administration has just answered, which the
 * index will only show at the next scan. Not in `titleDetail`, because they say
 * what the buttons may do and not what the title is.
 */
export async function TitleSeasons({ detail }: { detail: TitleDetail }) {
  if (
    detail.kind !== "tv" ||
    detail.alternateCut ||
    detail.seasons.length === 0
  )
    return null;
  const [openAsks, settled] = await Promise.all([
    openAsksFor(detail.kind, detail.providerId),
    settledAsksFor(detail.kind, detail.providerId),
  ]);
  return (
    <SeasonList
      providerId={detail.providerId}
      seasons={detail.seasons}
      availability={detail.availability}
      openAsks={openAsks}
      settled={settled}
    />
  );
}
