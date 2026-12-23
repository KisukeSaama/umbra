import type { PageProps } from "@/client/page";
import { UmbraFigure } from "@/components/brand";
import { daysUntil } from "@/components/formatting";
import { MarkNewsSeen } from "@/components/news-seen";
import { FrontNote } from "@/components/news/front-note";
import { Month } from "@/components/news/month";
import { Room } from "@/components/news/room";
import { ShareLine } from "@/components/news/share-line";
import { ANCHOR, YourTurn } from "@/components/news/your-turn";
import { PageTitle } from "@/components/page-title";
import { Pagination } from "@/components/pagination";
import { PollCard } from "@/components/poll-card";
import { SunArea } from "@/components/sun-area";
import type { PollView } from "@/lib/domain/polls";
import { useI18n } from "@/lib/i18n/client";

/**
 * What is new, and what one can do about it.
 *
 * It answers three questions in the order they are asked. What matters: one
 * thing in the opening, the pinned note or else the newest, or the open question
 * when no note was ever written. What can I do: the question and the
 * fundraiser, one gesture each. What else happened: a journal by month, where
 * the posters of what arrived say that the place is alive even in a month
 * nobody wrote in.
 *
 * Only the first page has a front; further back it is all journal, paged by
 * whole months. The note at the front is left out of the journal on every
 * page, so the months fall in the same place whichever page is open.
 *
 * Opening the first page is what takes the dot off the entry in the header, up
 * to the newest note (`MarkNewsSeen`), which the pinned one need not be.
 */
export default function NewsPage({ data, search }: PageProps<"news">) {
  const { t, locale } = useI18n();
  const { front, newestAt, poll, now, page, months, alongside } = data;
  const first = page.page === 1;
  // The question stands on the sheet when the note there is the one asking it,
  // and is the sheet when there is no note at all.
  const asking = poll && front?.poll?.id === poll.id ? poll : null;

  return (
    <>
      <PageTitle>{t("nav.news")}</PageTitle>
      <SunArea>
        <div className="umbra-container pb-8 sm:pb-10">
          <div className="flex items-end justify-between gap-4">
            <h1 className="umbra-title-1 self-center py-5 text-balance">
              {t("news.title")}
            </h1>
            {/* It sits on the sheet, so the sheet covers the very foot of it. */}
            <UmbraFigure
              pose="howl"
              alt=""
              preload
              sizes="(min-width: 1024px) 11rem, 7rem"
              className="mt-4 -mb-2 w-28 shrink-0 sm:w-36 lg:mr-12 lg:w-44"
            />
          </div>

          {first ? (
            <div className="relative">
              {front ? (
                /* The id is the anchor a notification points at, so a line in
                   the bell lands on the note it is about. */
                <div id={front.id} className={ANCHOR}>
                  <FrontNote
                    announcement={front}
                    question={
                      asking ? (
                        <div id={asking.id} className={ANCHOR}>
                          <PollCard
                            poll={asking}
                            daysLeft={daysUntil(asking.endsAt)}
                          />
                        </div>
                      ) : null
                    }
                    t={t}
                    locale={locale}
                  />
                </div>
              ) : poll ? (
                <div id={poll.id} className={ANCHOR}>
                  <PollCard
                    poll={poll}
                    daysLeft={daysUntil(poll.endsAt)}
                    wide
                  />
                </div>
              ) : (
                <p className="umbra-paper bg-card text-foreground rounded-3xl p-6 text-xl sm:p-10 sm:text-2xl">
                  {t("news.none")}
                </p>
              )}
            </div>
          ) : null}
        </div>
      </SunArea>

      {first && newestAt ? (
        <MarkNewsSeen through={newestAt.toISOString()} />
      ) : null}

      <div className="umbra-container pt-10 pb-8 sm:pt-12 sm:pb-10">
        <div className="space-y-14 sm:space-y-18">
          {alongside ? (
            <Alongside {...alongside} poll={front && !asking ? poll : null} />
          ) : null}

          {months.map((month, index) => (
            <Month
              key={month.key}
              month={month}
              now={now}
              large={first && index === 0}
              t={t}
              locale={locale}
            />
          ))}
        </div>

        <Pagination
          page={page}
          pathname="/news"
          params={search}
          label={t("pagination.news")}
          className="mt-12"
        />
      </div>
    </>
  );
}

/** What one can take part in, then what came of it and the room there is. */
function Alongside({
  poll,
  fundraiser,
  storage,
  share,
}: NonNullable<PageProps<"news">["data"]["alongside"]> & {
  poll: PollView | null;
}) {
  const { t, locale } = useI18n();
  const shared = share.titles + share.votes > 0;

  return (
    <>
      <YourTurn poll={poll} fundraiser={fundraiser} t={t} />
      {storage || shared ? (
        <div className="grid items-center gap-x-16 gap-y-12 lg:grid-cols-2 xl:gap-x-24">
          {storage ? <Room storage={storage} t={t} locale={locale} /> : null}
          <ShareLine share={share} t={t} locale={locale} />
        </div>
      ) : null}
    </>
  );
}
