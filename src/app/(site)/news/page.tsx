import type { Metadata } from "next";

import { EmptyNote } from "@/components/empty-note";
import { AnnounceIcon } from "@/components/icons";
import { MarkNewsSeen } from "@/components/news-seen";
import { FrontNote } from "@/components/news/front-note";
import { Month } from "@/components/news/month";
import { ShareLine } from "@/components/news/share-line";
import { ANCHOR, hasTurn, YourTurn } from "@/components/news/your-turn";
import { Pagination } from "@/components/pagination";
import { requireMemberPage } from "@/lib/auth/session";
import {
  featuredAnnouncement,
  latestAnnouncement,
} from "@/lib/domain/announcements";
import { currentFundraiser, journal, memberShare } from "@/lib/domain/journal";
import { recentlyAdded } from "@/lib/domain/library";
import { activePoll } from "@/lib/domain/polls";
import { storageOutlook } from "@/lib/domain/storage";
import { getI18n } from "@/lib/i18n/server";
import { parsePage, toSearchParams } from "@/lib/pagination";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("nav.news") };
}

/** Posters read for the wall behind a note that came without a picture. */
const WALL_TITLES = 18;

/**
 * What is new, and what one can do about it.
 *
 * It used to be a feed, read top to bottom by nobody. Now it answers three
 * questions in the order they are asked. What matters: one note at the front,
 * the pinned one or else the newest, in the dark room of the page. What can I
 * do: the open question, the fundraiser, the room left, beside it and in one
 * gesture each. What else happened: a journal by month, where the posters of
 * what arrived say that the place is alive even in a month nobody wrote in.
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

  const [pinned, newest] = await Promise.all([
    featuredAnnouncement(account.id),
    latestAnnouncement(account.id),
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

  return (
    <div className="umbra-container py-8 sm:py-12">
      <header className="mb-6 sm:mb-8">
        <h1 className="text-4xl tracking-tight sm:text-5xl">
          {t("news.title")}
        </h1>
      </header>

      {first && newest?.publishedAt ? (
        <MarkNewsSeen through={newest.publishedAt.toISOString()} />
      ) : null}

      <div className="space-y-16 sm:space-y-20">
        {first ? <Opening accountId={account.id} front={front} /> : null}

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
  );
}

/** The front, what is within reach beside it, and what came of taking part. */
async function Opening({
  accountId,
  front,
}: {
  accountId: string;
  front: Awaited<ReturnType<typeof latestAnnouncement>>;
}) {
  const { t, locale } = await getI18n();
  const [poll, fundraiser, storage, share, wall] = await Promise.all([
    activePoll(accountId),
    currentFundraiser(accountId, front?.id),
    storageOutlook(),
    memberShare(accountId),
    front && !front.image ? recentlyAdded(WALL_TITLES) : [],
  ]);
  const turn = { poll, fundraiser, storage };

  const beside = front && hasTurn(turn);

  return (
    <div
      className={cn(
        "grid gap-x-12 gap-y-10",
        // What came of taking part closes the column under the front, so the
        // block beside it can be longer without stretching the picture.
        beside &&
          "lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]",
      )}
    >
      {front ? (
        /* The id is the anchor a notification points at, so a line in the
           bell lands on the note it is about. */
        <div id={front.id} className={cn("min-w-0", ANCHOR)}>
          <FrontNote announcement={front} wall={wall} t={t} locale={locale} />
        </div>
      ) : (
        <EmptyNote icon={AnnounceIcon}>{t("news.none")}</EmptyNote>
      )}
      {hasTurn(turn) ? (
        <div
          className={cn("min-w-0", beside && "lg:col-start-2 lg:row-span-2")}
        >
          <YourTurn {...turn} t={t} locale={locale} />
        </div>
      ) : null}
      <ShareLine share={share} t={t} locale={locale} />
    </div>
  );
}
