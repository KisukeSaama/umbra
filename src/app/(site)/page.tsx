import { Suspense } from "react";

import { AnnouncementCard } from "@/components/home/announcement-card";
import { FeaturedNote } from "@/components/home/featured-note";
import { Hero } from "@/components/home/hero";
import { InProgressRequests } from "@/components/home/in-progress-requests";
import { MyRequests } from "@/components/home/my-requests";
import { RecentlyAdded } from "@/components/home/recently-added";
import { ServerLife } from "@/components/home/server-life";
import { StorageCard } from "@/components/home/storage-card";
import { UpcomingEpisodes } from "@/components/home/upcoming";
import { daysUntil } from "@/components/formatting";
import { PollCard } from "@/components/poll-card";
import { Shelf } from "@/components/shelf";
import { CardSkeleton, ShelfSkeleton } from "@/components/skeletons";
import { requireMemberPage } from "@/lib/auth/session";
import { monthlyStats } from "@/lib/domain/analytics";
import {
  featuredAnnouncement,
  latestAnnouncement,
} from "@/lib/domain/announcements";
import { trendingShelf } from "@/lib/domain/discovery";
import { followUpGlance } from "@/lib/domain/follow-up";
import { recentlyAdded } from "@/lib/domain/library";
import { activePoll } from "@/lib/domain/polls";
import { inProgressRequests } from "@/lib/domain/requests";
import { upcomingEpisodes, watchingThisWeek } from "@/lib/domain/series";
import { storageOutlook } from "@/lib/domain/storage";
import { getI18n } from "@/lib/i18n/server";

/** Enough of the week to fill both of its columns. */
const WEEK_EPISODES = 14;

/**
 * The home page, in the order the questions come.
 *
 * What do I want to watch, with the one thing the server has to say beside it.
 * Where are the things I asked for. What just landed. Then the life of the
 * server in one row, the week ahead, and last what the rest of the world is
 * watching, for whoever is still looking.
 *
 * The word in the opening is chosen, never stacked: the note the staff pinned,
 * else the open question until it is answered. The rest waits in the row made
 * for it, and nothing is ever said in both places.
 */
export default async function HomePage() {
  const account = await requireMemberPage();
  const { locale } = await getI18n();

  const [recent, mine, inProgress, poll, featured, storage, stats] =
    await Promise.all([
      recentlyAdded(14),
      followUpGlance(account.id),
      inProgressRequests(5),
      activePoll(account.id),
      featuredAnnouncement(account.id),
      storageOutlook(),
      monthlyStats(),
    ]);
  const pollFirst = !featured && poll !== null && poll.votedOptionId === null;
  // With the reader, so the thumbs on the home card show what they pressed on
  // the feed. The note already leading the page is left out, and so is the one
  // that only carries the question shown beside it.
  const announcement = await latestAnnouncement(
    account.id,
    featured?.id,
    poll?.id,
  );

  const question = poll ? (
    <PollCard poll={poll} daysLeft={daysUntil(poll.endsAt)} />
  ) : null;

  return (
    <>
      <Hero posters={recent}>
        {featured ? (
          <FeaturedNote announcement={featured} />
        ) : pollFirst ? (
          question
        ) : null}
      </Hero>

      <div className="umbra-container space-y-10 pt-6 pb-8 sm:space-y-14 sm:pb-12">
        <MyRequests entries={mine} />
        <RecentlyAdded items={recent} />

        {announcement || storage || (poll && !pollFirst) ? (
          <ServerLife stats={stats}>
            {pollFirst ? null : question}
            {announcement ? (
              <AnnouncementCard announcement={announcement} />
            ) : null}
            {storage ? <StorageCard storage={storage} /> : null}
          </ServerLife>
        ) : null}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div
            className={
              inProgress.length > 0 ? "lg:col-span-2" : "lg:col-span-3"
            }
          >
            <Suspense fallback={<CardSkeleton lines={5} />}>
              <ThisWeek accountId={account.id} locale={locale} />
            </Suspense>
          </div>
          <InProgressRequests requests={inProgress} />
        </div>

        {/* One shelf from the wider world on the home page, and only one: the
            rest of that lives on its own page, which is where you go when you
            came without an idea. A refused listing costs this rail alone. */}
        <Suspense fallback={<ShelfSkeleton />}>
          <TrendingRail locale={locale} />
        </Suspense>
      </div>
    </>
  );
}

async function TrendingRail({ locale }: { locale: string }) {
  const { t } = await getI18n();
  return (
    <Shelf
      title={t("section.trending")}
      items={await trendingShelf(locale)}
      href="/discover"
    />
  );
}

/**
 * The week of what this member watches. It asks the provider about each show,
 * so it streams in on its own rather than holding the page. The history behind
 * it is read live and dropped with the render, never stored.
 */
async function ThisWeek({
  accountId,
  locale,
}: {
  accountId: string;
  locale: string;
}) {
  const watching = await watchingThisWeek(accountId, locale, WEEK_EPISODES);
  const personal = watching.length > 0;
  return (
    <UpcomingEpisodes
      episodes={personal ? watching : await upcomingEpisodes(WEEK_EPISODES)}
      personal={personal}
    />
  );
}
