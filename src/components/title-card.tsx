import Link from "next/link";

import { formatPosterScore } from "@/components/formatting";
import { Poster } from "@/components/poster";
import { QuickRequest } from "@/components/quick-request";
import { Score } from "@/components/score";
import { CARD_LINES } from "@/components/skeletons";
import { StatePill } from "@/components/state-pill";
import type { Availability } from "@/lib/domain/catalog";
import { getI18n } from "@/lib/i18n/server";
import type { MediaKind } from "@/lib/providers/metadata";

/**
 * One title, everywhere.
 *
 * Every card carries its state, because the question a member arrives with is
 * always the same: is this already here. It is said once, on the poster, so a
 * rail can be read without stopping to compare; what is known about the title
 * sits on the one line under its name. A name takes two lines when it needs
 * them, since the films of a saga only differ at the end, and the room for both
 * is always there, so every card is the same height.
 *
 * The card is a link to the title's own page rather than a button that opens
 * something: it can be shared, opened in a tab and come back through history
 * like anything else on the web.
 */
export async function TitleCard({
  kind,
  providerId,
  title,
  year,
  posterUrl,
  voteAverage,
  voteCount,
  availability,
  preload = false,
  sizes = "(min-width: 640px) 13rem, 10rem",
}: {
  kind: MediaKind;
  providerId: string;
  title: string;
  year: number | null;
  posterUrl: string | null;
  voteAverage?: number | null;
  voteCount?: number;
  availability?: Availability;
  preload?: boolean;
  /** How wide the rail draws it, when that is not the usual width. */
  sizes?: string;
}) {
  const { t, locale } = await getI18n();
  const ratingLabel = formatPosterScore(voteAverage, voteCount, locale);

  const card = (
    <Link
      href={`/title/${kind}/${providerId}`}
      className="group focus-visible:ring-ring block rounded-lg outline-none focus-visible:ring-3"
    >
      {/* A finger gets an answer the moment it lands: the poster gives a
          little under the press, before the page has moved. */}
      <div className="relative transition-transform duration-200 ease-(--ease-out-quart) group-active:scale-[0.97]">
        <Poster
          src={posterUrl}
          alt={title}
          captioned
          preload={preload}
          sizes={sizes}
        />
        <StatePill availability={availability} t={t} />
      </div>

      {/* The hover is answered by the poster lifting and by the title being
          underlined: orange is for the one act, and a rail of card titles lighting up
          would be a screenful of them. */}
      <div className={CARD_LINES}>
        <p
          className="line-clamp-2 text-sm leading-snug font-medium wrap-break-word group-hover:underline"
          title={title}
        >
          {/* French sets a space before these, and the line must not break there. */}
          {title.replace(/ (?=[:;?!])/g, "\u00a0")}
        </p>
        <p className="text-muted-foreground mt-0.5 flex items-center gap-1 text-xs tabular-nums">
          <span className="truncate">
            {kind === "movie" ? t("common.movie") : t("common.series")}
            {year ? ` · ${year}` : ""}
          </span>
          {ratingLabel ? (
            <Score value={ratingLabel} className="ml-auto" />
          ) : null}
        </p>
      </div>
    </Link>
  );

  if (availability !== "absent") return card;
  return (
    <div className="relative">
      {card}
      <QuickRequest kind={kind} providerId={providerId} title={title} />
    </div>
  );
}
