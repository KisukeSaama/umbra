import { Suspense } from "react";

import { Hero } from "@/components/home/hero";
import { InProgressRequests } from "@/components/home/in-progress-requests";
import { NewsCard, POLL_ANCHOR } from "@/components/home/news-card";
import { RecentlyAdded } from "@/components/home/recently-added";
import {
  REQUESTS_AT_A_GLANCE,
  RequestsCard,
} from "@/components/home/requests-card";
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
import { cn } from "@/lib/utils";

/**
 * Two weeks of broadcasts, the one behind and the one ahead. The list is read
 * from its oldest day, so a short limit would cut the week it is there for.
 */
const WEEK_EPISODES = 40;

/**
 * The home page, in the order the questions come.
 *
 * What does the server have to say, and where are the things I asked for: both
 * on the first screen, side by side, under the search. Then what just landed and
 * what my shows are doing this week. Then taking part, in one band of its own:
 * the question and the room left. Past it the wider picture: what others are
 * waiting for, and what the rest of the world is watching.
 *
 * A note is told once. The question is the exception: the opening names it while
 * it waits for an answer, and leads to where it is given.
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
  const latest = await latestAnnouncement(account.id, featured?.id, poll?.id);
  // The pinned note leads, else the latest one; the other is then a line.
  const note = featured ?? latest;
  const other = featured ? latest : null;
  const unanswered = poll && poll.votedOptionId === null ? poll : null;

  return (
    <>
      <Hero>
        <div
          className={cn(
            "grid gap-4 sm:gap-5",
            (note || unanswered) &&
              "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]",
          )}
        >
          {note ? (
            <NewsCard note={note} other={other} question={unanswered} />
          ) : unanswered ? (
            <div className="dark umbra-night dark:bg-card! rounded-3xl p-5 sm:p-7">
              <PollCard
                poll={unanswered}
                daysLeft={daysUntil(unanswered.endsAt)}
              />
            </div>
          ) : null}
          <RequestsCard entries={mine.slice(0, REQUESTS_AT_A_GLANCE)} />
        </div>
      </Hero>

      <div className="umbra-container space-y-12 pt-9 pb-12 sm:space-y-14 sm:pb-16">
        <RecentlyAdded items={recent} />
        <Suspense fallback={<WeekSkeleton />}>
          <ThisWeek accountId={account.id} locale={locale} />
        </Suspense>
      </div>

      {storage || (poll && note) ? (
        <ServerLife stats={stats}>
          {poll && note ? (
            <div id={POLL_ANCHOR} className="scroll-mt-24">
              <PollCard poll={poll} daysLeft={daysUntil(poll.endsAt)} />
            </div>
          ) : null}
          {storage ? <RoomLeft storage={storage} /> : null}
        </ServerLife>
      ) : null}

      <div className="umbra-container space-y-12 pt-12 pb-8 sm:space-y-14 sm:pt-16 sm:pb-10">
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
