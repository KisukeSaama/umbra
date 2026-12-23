import {
  FundingNotice,
  NoteImage,
  NoteLink,
} from "@/components/announcement-parts";
import { daysUntil } from "@/components/formatting";
import { PollCard } from "@/components/poll-card";
import type { AnnouncementView } from "@/lib/domain/announcements";
import type { PollView } from "@/lib/domain/polls";
import type { Translator } from "@/lib/i18n";
import { bindPunctuation } from "@/lib/typography";

/** Where an anchor from the bell lands: clear of the sticky header. */
export const ANCHOR = "scroll-mt-[calc(var(--umbra-sticky-top)+1rem)]";

/**
 * What a member can take part in, right under the news: the open question and
 * the fundraiser, each at the width of the page and with one gesture to make.
 *
 * An answer already given steps behind what is still waiting for one.
 */
export function YourTurn({
  poll,
  fundraiser,
  t,
}: {
  poll: PollView | null;
  fundraiser: AnnouncementView | null;
  t: Translator;
}) {
  if (!poll && !fundraiser) return null;

  const question = poll ? (
    <div key="poll" id={poll.id} className={ANCHOR}>
      <PollCard poll={poll} daysLeft={daysUntil(poll.endsAt)} wide plain />
    </div>
  ) : null;
  const giving = fundraiser ? (
    <Fundraiser key="fundraiser" note={fundraiser} t={t} />
  ) : null;

  return (
    <section aria-label={t("news.turn")} className="space-y-12 sm:space-y-14">
      {poll?.votedOptionId ? [giving, question] : [question, giving]}
    </section>
  );
}

/**
 * A fundraiser that is not the note at the front: what it is for on one side,
 * the way to its page on the other, and the fixed line. Nothing else about
 * money is said, here or anywhere (ADR 0010).
 */
function Fundraiser({ note, t }: { note: AnnouncementView; t: Translator }) {
  return (
    <div className="bg-secondary flex flex-col overflow-hidden rounded-3xl lg:flex-row">
      {note.image ? (
        <NoteImage
          image={{ ...note.image, alt: "" }}
          wide="18rem"
          tall={20}
          className="h-40 object-cover sm:h-56 lg:h-auto lg:w-72 lg:shrink-0"
        />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-6 p-6 sm:p-10 lg:flex-row lg:items-center lg:gap-16">
        <div className="min-w-0 flex-1">
          <p className="text-primary text-base font-medium">
            {t("news.category.funding")}
          </p>
          <h2 className="umbra-heading-1 mt-2 text-balance">
            {bindPunctuation(note.title)}
          </h2>
        </div>
        <div className="min-w-0 space-y-4 lg:max-w-xs">
          <NoteLink announcement={note} t={t} />
          <FundingNotice t={t} />
        </div>
      </div>
    </div>
  );
}
