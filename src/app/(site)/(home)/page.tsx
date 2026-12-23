import { Suspense } from "react";

import { FeaturedNote } from "@/components/home/featured-note";
import { Hero } from "@/components/home/hero";
import { InProgressRequests } from "@/components/home/in-progress-requests";
import { LatestNote } from "@/components/home/latest-note";
import { MyRequests } from "@/components/home/my-requests";
import { RecentlyAdded } from "@/components/home/recently-added";
import { RoomLeft } from "@/components/home/room-left";
import { ServerLife } from "@/components/home/server-life";
import { Week } from "@/components/home/week";
import { daysUntil } from "@/components/formatting";
import { PollCard } from "@/components/poll-card";
import { Shelf } from "@/components/shelf";
import { ShelfSkeleton, WeekSkeleton } from "@/components/skeletons";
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

/**
 * Two weeks of broadcasts, the one behind and the one ahead. The list is read
 * from its oldest day, so a short limit would cut the week it is there for.
 */
const WEEK_EPISODES = 40;

/**
 * The home page, in the order the questions come.
 *
 * What do I want to watch, with the one thing the server has to say beside it.
 * Where are the things I asked for, what just landed, what my shows are doing
 * this week. Then the life of the server in one band of its own, and past it
 * the wider picture: what others are waiting for, and what the rest of the
 * world is watching, for whoever is still looking.
 *
 * The word in the opening is chosen, never stacked: the note the staff pinned,
 * else the open question until it is answered. The rest waits in the band made
 * for it, and nothing is ever said in both places.
 */
export default async function HomePage() {
  const account = await requireMemberPage();
  const { locale } = await getI18n();

  const [recent, mine, inProgress, poll, featured, storage, stats] =
    await Promise.all([
      recentlyAdded(14),
      followUpGlance(account.id),
      inProgressRequests(10),
      activePoll(account.id),
      featuredAnnouncement(account.id),
      storageOutlook(),
      monthlyStats(),
    ]);
  const pollFirst = !featured && poll !== null && poll.votedOptionId === null;
  // The note already leading the page is left out, and so is the one that only
  // carries the question shown beside it.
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

      <div className="umbra-container space-y-16 pt-10 pb-16 sm:space-y-20 sm:pt-12 sm:pb-20">
        <MyRequests entries={mine} />
        <RecentlyAdded items={recent} />
        <Suspense fallback={<WeekSkeleton />}>
          <ThisWeek accountId={account.id} locale={locale} />
        </Suspense>
      </div>

      {announcement || storage || (poll && !pollFirst) ? (
        <ServerLife stats={stats}>
          {announcement ? <LatestNote announcement={announcement} /> : null}
          {pollFirst ? null : question}
          {storage ? <RoomLeft storage={storage} /> : null}
        </ServerLife>
      ) : null}

      <div className="umbra-container space-y-16 pt-16 pb-8 sm:space-y-20 sm:pt-20 sm:pb-12">
        <InProgressRequests requests={inProgress} />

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
    <Week
      episodes={personal ? watching : await upcomingEpisodes(WEEK_EPISODES)}
      personal={personal}
    />
  );
}
