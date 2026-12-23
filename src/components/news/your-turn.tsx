import {
  FundingNotice,
  NoteImage,
  NoteLink,
} from "@/components/announcement-parts";
import { daysUntil } from "@/components/formatting";
import { PollCard } from "@/components/poll-card";
import type { AnnouncementView } from "@/lib/domain/announcements";
import type { PollView } from "@/lib/domain/polls";
import type { StorageOutlook } from "@/lib/domain/storage";
import { roughly } from "@/lib/domain/storage-room";
import { formatBytes } from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";

/** Where an anchor from the bell lands: clear of the sticky header. */
export const ANCHOR = "scroll-mt-[calc(var(--umbra-sticky-top)+1rem)]";

/**
 * Whether there is anything a member can do right now.
 *
 * Room on the disks is only something to act on once it runs short, when what
 * to ask for first becomes a choice. While there is plenty it keeps company to
 * the rest and never calls anybody over on its own.
 */
export function hasTurn({ poll, fundraiser, storage }: Turn): boolean {
  return Boolean(poll || fundraiser || (storage && storage.state !== "roomy"));
}

type Turn = {
  poll: PollView | null;
  fundraiser: AnnouncementView | null;
  storage: StorageOutlook | null;
};

/**
 * What a member can do for the place, within reach of the news.
 *
 * Three things of three shapes, because they ask three different things: a
 * question is a sheet to press, a fundraiser an invitation on a warm ground,
 * and the room left a figure on the bare page. An answer already given steps
 * behind what is still waiting for one.
 *
 * The room never mentions the fundraiser: it is not something a contribution
 * buys (ADR 0010, ADR 0019).
 */
export function YourTurn({
  poll,
  fundraiser,
  storage,
  t,
  locale,
}: Turn & { t: Translator; locale: Locale }) {
  const question = poll ? (
    <div key="poll" id={poll.id} className={ANCHOR}>
      <PollCard poll={poll} daysLeft={daysUntil(poll.endsAt)} bare />
    </div>
  ) : null;
  const giving = fundraiser ? (
    <Fundraiser key="fundraiser" note={fundraiser} t={t} />
  ) : null;

  return (
    <section aria-labelledby="news-turn">
      <h2
        id="news-turn"
        className="mb-5 text-[1.375rem] leading-tight font-semibold tracking-[-0.02em] sm:text-[1.75rem]"
      >
        {t("news.turn")}
      </h2>
      <div className="space-y-6">
        {poll?.votedOptionId ? [giving, question] : [question, giving]}
        {storage ? <Room storage={storage} t={t} locale={locale} /> : null}
      </div>
    </section>
  );
}

function Fundraiser({ note, t }: { note: AnnouncementView; t: Translator }) {
  return (
    <div className="bg-accent text-accent-foreground space-y-4 rounded-2xl p-5 sm:p-6">
      <div className="flex items-center gap-4">
        {note.image ? (
          <NoteImage
            image={{ ...note.image, alt: "" }}
            className="size-16 shrink-0 rounded-lg object-cover"
          />
        ) : null}
        <p className="text-lg leading-snug font-semibold tracking-tight text-balance">
          {note.title}
        </p>
      </div>
      <NoteLink announcement={note} t={t} variant="ink" />
      <FundingNotice t={t} />
    </div>
  );
}

/** The free space, in films when they can be weighed and in bytes otherwise. */
function Room({
  storage,
  t,
  locale,
}: {
  storage: StorageOutlook;
  t: Translator;
  locale: Locale;
}) {
  const films = storage.room.movies ? roughly(storage.room.movies) : null;
  return (
    <div className="border-foreground/10 border-t pt-5">
      <p className="text-muted-foreground text-sm">
        {t(films ? "news.room" : "news.room.free")}
      </p>
      <p className="umbra-figure mt-2 text-[2.75rem]">
        {films
          ? t("storage.unit.movies", {
              count: films,
              value: new Intl.NumberFormat(locale).format(films),
            })
          : formatBytes(storage.availableBytes, locale)}
      </p>
      <p className="mt-3 text-base leading-relaxed text-pretty">
        {t(storage.state === "roomy" ? "news.room.roomy" : "news.room.tight")}
      </p>
    </div>
  );
}
