import type { PageProps } from "@/client/page";
import { useRead } from "@/client/query";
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
import { Part } from "@/components/part";
import { PollCard } from "@/components/poll-card";
import { Shelf } from "@/components/shelf";
import { ShelfSkeleton, WeekSkeleton } from "@/components/skeletons";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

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
export default function HomePage({ data }: PageProps<"home">) {
  const { recent, mine, inProgress, poll, featured, latest, storage, stats } =
    data;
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
        <Part fallback={<WeekSkeleton />}>
          <ThisWeek />
        </Part>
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
        <Part fallback={<ShelfSkeleton />}>
          <TrendingRail />
        </Part>
      </div>
    </>
  );
}

function TrendingRail() {
  const { t } = useI18n();
  const items = useRead("trending");
  return <Shelf title={t("section.trending")} items={items} href="/discover" />;
}

/** The week of what this member watches, or of everything when that is quiet. */
function ThisWeek() {
  const { episodes, personal, today } = useRead("home/week");
  return <Week episodes={episodes} personal={personal} today={today} />;
}
