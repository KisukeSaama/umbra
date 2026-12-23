import Link from "next/link";
import { Fragment, Suspense } from "react";

import { formatScore } from "@/components/formatting";
import { CutIcon, StarIcon } from "@/components/icons";
import { NightPicture, Still } from "@/components/night-picture";
import { Poster } from "@/components/poster";
import { SeasonList } from "@/components/season-list";
import { TitleActions } from "@/components/title-actions";
import { Trailer } from "@/components/trailer";
import { isOnServer } from "@/lib/domain/availability";
import { titleScore, type TitleDetail } from "@/lib/domain/catalog";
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
 * about it; the synopsis reads after. The poster only stands in for a picture
 * the provider does not have: beside one, it said the same film twice and took
 * the room of the name.
 */
export async function TitleView({
  detail,
  leads,
  accountId,
  plex,
  trailer,
  back,
}: {
  detail: TitleDetail;
  /** Who signs it: the directors of a film, the creators of a show. */
  leads: PersonCard[];
  /** Who is looking, to tell "you asked for this" from "somebody did". */
  accountId: string;
  /** Where to watch it, when it is here. */
  plex: { web: string; app: string } | null;
  /** The YouTube key of its trailer, when it has one. */
  trailer: string | null;
  /** The way out, drawn over the picture. */
  back: React.ReactNode;
}) {
  const { t, locale } = await getI18n();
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
    <article
      data-umbra-top="night"
      className="dark umbra-night umbra-cut-foot relative dark:[--background:var(--card)]!"
    >
      <NightPicture>
        <Still
          backdropUrl={detail.backdropUrl}
          posterUrl={detail.posterUrl}
          preload
        />
      </NightPicture>

      <div className="umbra-container relative flex min-h-[34rem] flex-col justify-between gap-10 pt-5 pb-[calc(var(--umbra-slant)+2rem)] sm:pt-7 lg:min-h-[clamp(38rem,calc(100svh-6rem),60rem)]">
        {back}

        <div
          className={cn(
            "lg:flex lg:items-end lg:gap-12",
            // What is seen of the picture on a phone before the words begin.
            detail.backdropUrl && "pt-44 sm:pt-64 lg:pt-0",
          )}
        >
          {detail.backdropUrl || !detail.posterUrl ? null : (
            <div className="mb-6 w-40 shrink-0 lg:mb-0 lg:w-72">
              <Poster
                src={detail.posterUrl}
                alt={detail.title}
                captioned
                sizes="(min-width: 1024px) 18rem, 10rem"
              />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h1
              className={cn(
                "max-w-[58rem] pb-[0.1em] text-balance",
                detail.title.length > 26 ? "umbra-title-2" : "umbra-title-1",
              )}
            >
              {bindPunctuation(detail.title)}
            </h1>
            {detail.originalTitle ? (
              <p className="text-foreground/80 mt-1 text-base sm:text-lg">
                {detail.originalTitle}
              </p>
            ) : null}

            {/* The score and the genres are what a title is worth and what it
                is, read before the synopsis. The star is ink, not orange: it is
                a fact about the title, not something to act on. */}
            <p className="text-foreground/80 mt-3 text-base tabular-nums sm:text-lg">
              <Suspense
                fallback={
                  // A span and not `Skeleton`: a paragraph cannot hold a div.
                  <span
                    aria-hidden
                    className="umbra-shimmer bg-muted mr-2.5 inline-block h-[1em] w-11 rounded-md align-middle"
                  />
                }
              >
                <Score kind={detail.kind} providerId={detail.providerId} />
              </Suspense>
              <span>{facts.join(" · ")}</span>
              {/* The cut sits with the year and the kind, because it is what
                  the title is here rather than something that is late. */}
              {detail.alternateCut ? (
                <Badge variant="secondary" className="ml-2.5 h-7 px-3 text-sm">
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
                trailer={
                  trailer ? <Trailer id={trailer} title={detail.title} /> : null
                }
              />
            </div>

            {detail.overview ? (
              <p className="mt-7 max-w-[62ch] text-base leading-relaxed text-pretty lg:text-lg">
                {detail.overview}
              </p>
            ) : null}
            {detail.alternateCut ? (
              <p className="text-foreground/80 mt-4 max-w-[62ch] text-base leading-relaxed">
                {t("title.cut.note")}
              </p>
            ) : null}
            {leads.length > 0 ? (
              <p className="text-foreground/80 mt-4 text-base">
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
                      className="text-foreground focus-visible:ring-ring rounded-sm py-2 font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3"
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
 * What the title is worth, streamed in after it: the score of an anime comes
 * from a provider of its own, which may take its time. The wait holds the width
 * of the figure, so the line it opens does not move when it lands.
 */
async function Score({
  kind,
  providerId,
}: Pick<TitleDetail, "kind" | "providerId">) {
  const { t, locale } = await getI18n();
  const rated = await titleScore(kind, providerId, locale);
  if (!rated || rated.voteAverage === null || rated.voteCount < SCORE_MIN_VOTES)
    return null;

  const score = formatScore(rated.voteAverage, locale);
  // The number is out of ten either way; the label says whose it is.
  const label = t(
    rated.scoreSource === "myanimelist" ? "title.scoreMal" : "title.score",
    { score },
  );
  return (
    <span
      className="text-foreground mr-2.5 inline-flex items-center gap-1.5 font-medium"
      title={label}
    >
      <StarIcon className="size-4" aria-hidden />
      <span aria-hidden>{score}</span>
      <span className="sr-only">{label}</span>
    </span>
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
