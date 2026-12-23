import type { Metadata } from "next";

import { UmbraFigure } from "@/components/brand";
import { daysUntil } from "@/components/formatting";
import { MarkNewsSeen } from "@/components/news-seen";
import { FrontNote } from "@/components/news/front-note";
import { Month } from "@/components/news/month";
import { Room } from "@/components/news/room";
import { ShareLine } from "@/components/news/share-line";
import { ANCHOR, YourTurn } from "@/components/news/your-turn";
import { Pagination } from "@/components/pagination";
import { PollCard } from "@/components/poll-card";
import { SunArea } from "@/components/sun-area";
import { requireMemberPage } from "@/lib/auth/session";
import {
  featuredAnnouncement,
  latestAnnouncement,
} from "@/lib/domain/announcements";
import { currentFundraiser, journal, memberShare } from "@/lib/domain/journal";
import { activePoll, type PollView } from "@/lib/domain/polls";
import { storageOutlook } from "@/lib/domain/storage";
import { getI18n } from "@/lib/i18n/server";
import { parsePage, toSearchParams } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.news") };
}

/**
 * What is new, and what one can do about it.
 *
 * It answers three questions in the order they are asked. What matters: one
 * thing on the orange, the pinned note or else the newest, or the open question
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
export default async function NewsPage({ searchParams }: PageProps<"/news">) {
  const account = await requireMemberPage();
  const { t, locale } = await getI18n();
  const params = toSearchParams(await searchParams);

  const [pinned, newest, poll] = await Promise.all([
    featuredAnnouncement(account.id),
    latestAnnouncement(account.id),
    activePoll(account.id),
  ]);
  const front = pinned ?? newest;
  const now = new Date();
  const { page, months } = await journal(
    account.id,
    parsePage(params.get("page")),
    front?.id,
    now,
  );
  const first = page.page === 1;
  // The question stands on the sheet when the note there is the one asking it,
  // and is the sheet when there is no note at all.
  const asking = poll && front?.poll?.id === poll.id ? poll : null;

  return (
    <>
      <SunArea>
        <div className="umbra-container pb-[calc(var(--umbra-slant)+1.5rem)] sm:pb-[calc(var(--umbra-slant)+2.5rem)]">
          <div className="flex items-end justify-between gap-4">
            <h1 className="py-8 text-[3.25rem] leading-[0.98] text-balance sm:py-12 sm:text-[5rem] lg:self-center xl:text-[6.25rem]">
              {t("news.title")}
            </h1>
            {/* It sits on the sheet, so the sheet covers the very foot of it. */}
            <UmbraFigure
              alt=""
              preload
              sizes="(min-width: 1024px) 18rem, 10rem"
              className="mt-6 -mb-2 w-36 shrink-0 sm:w-52 lg:mr-12 lg:w-68"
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

      {first && newest?.publishedAt ? (
        <MarkNewsSeen through={newest.publishedAt.toISOString()} />
      ) : null}

      <div className="umbra-container pt-12 pb-8 sm:pt-16 sm:pb-12">
        <div className="space-y-20 sm:space-y-28">
          {first ? (
            <Alongside
              accountId={account.id}
              frontId={front?.id}
              poll={front && !asking ? poll : null}
            />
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
          params={params}
          label={t("pagination.news")}
          className="mt-16"
        />
      </div>
    </>
  );
}

/** What one can take part in, then what came of it and the room there is. */
async function Alongside({
  accountId,
  frontId,
  poll,
}: {
  accountId: string;
  frontId?: string;
  poll: PollView | null;
}) {
  const { t, locale } = await getI18n();
  const [fundraiser, storage, share] = await Promise.all([
    currentFundraiser(accountId, frontId),
    storageOutlook(),
    memberShare(accountId),
  ]);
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
