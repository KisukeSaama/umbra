"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";

import { request, requestError } from "@/components/client-api";
import { formatPercent } from "@/components/formatting";
import { CheckIcon } from "@/components/icons";
import type { PollView } from "@/lib/domain/polls";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import type { Translator } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { applyVote } from "@/lib/votes";

/**
 * A poll: press an answer, and it is given. No comments and no free text,
 * which is exactly why this needs no moderation.
 *
 * One gesture rather than two. Choosing and then confirming protected nobody,
 * since a vote moves for as long as the question is open, and the second
 * button is where people stopped.
 *
 * Results only show once you have voted, so the standings do not steer the
 * vote. A closed poll shows them to everyone: there is no vote left to steer.
 * They show the moment the answer is pressed, and go back if it is refused.
 *
 * It has no box of its own: it stands in a column of whatever area it is put in.
 * `wide` is the same question given the width of the page, set as large as it
 * matters, the answers beside it on a desk; it then lies on a black sheet unless
 * it is asked to stay `plain` on the page.
 */
export function PollCard({
  poll: serverPoll,
  daysLeft = null,
  wide = false,
  plain = false,
}: {
  poll: PollView | null;
  /**
   * Whole days until the question closes, counted by the server, or `null` when
   * it has no end date. It is not counted here: a clock read while rendering
   * and read again while hydrating gives two different answers for the same
   * screen.
   */
  daysLeft?: number | null;
  wide?: boolean;
  plain?: boolean;
}) {
  const t = useTranslator();
  const locale = useLocale();

  const [poll, setPoll] = useState(serverPoll);
  const [submitting, setSubmitting] = useState(false);
  // The split is only revealed in motion when the vote just landed here; a
  // poll already voted on an earlier visit is simply read.
  const [justVoted, setJustVoted] = useState(false);
  const [focused, setFocused] = useState<number | null>(null);
  const options = useRef<(HTMLButtonElement | null)[]>([]);

  /**
   * The poll the page came with wins over the one this card is holding.
   *
   * Anything that calls `router.refresh()`, a vote elsewhere or a notification
   * arriving, re-renders the server component above with a newer poll. Seeding
   * state from props only once meant a question closed in the administration
   * stayed open here until the tab was reloaded, and the fill animation replayed
   * on every refresh because the props no longer matched what was on screen.
   */
  const [shownFor, setShownFor] = useState(serverPoll);
  if (shownFor !== serverPoll) {
    setShownFor(serverPoll);
    setPoll(serverPoll);
    setJustVoted(false);
  }

  // No question, no card: an empty note in a column of its own says nothing a
  // member can act on, so the card leaves the page the way the shelves do.
  if (!poll) return null;

  const hasVoted = poll.votedOptionId !== null;
  const showResults = hasVoted || poll.closed;
  const timeLeft = timeLeftLabel(poll, daysLeft, t);
  // One tab stop for the group, on the option last walked to, or on the
  // answer given, or on the first: a radio group is one control, and Tab is
  // for leaving it.
  const tabStop =
    focused ??
    Math.max(
      0,
      poll.options.findIndex((option) => option.id === poll.votedOptionId),
    );

  async function vote(optionId: string) {
    // The options are not disabled while the vote travels: that would drop the
    // focus of whoever answered from the keyboard.
    if (!poll || poll.closed || submitting) return;
    if (poll.votedOptionId === optionId) return;
    const previous = poll;
    setPoll(applyVote(poll, optionId));
    setJustVoted(!hasVoted);
    setSubmitting(true);
    try {
      const body = await request<{ poll: PollView }>(
        `/api/polls/${poll.id}/vote`,
        { method: "POST", body: { optionId } },
      );
      setPoll(body.poll);
    } catch (error) {
      setPoll(previous);
      toast.error(requestError(t, error));
    } finally {
      setSubmitting(false);
    }
  }

  /**
   * Arrows walk the group without answering. A radio group usually carries the
   * choice along with the focus, but here the choice is the vote: walking past
   * an answer must not give it. Enter and Space do, as on any button.
   */
  function onOptionKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (!poll) return;
    const step =
      event.key === "ArrowDown" || event.key === "ArrowRight"
        ? 1
        : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? -1
          : 0;
    if (step === 0) return;

    event.preventDefault();
    const total = poll.options.length;
    options.current[(index + step + total) % total]?.focus();
  }

  const standing = (
    <div
      className={cn(
        "text-muted-foreground flex flex-wrap items-baseline gap-x-4 gap-y-1 tabular-nums",
        wide ? "mt-5 text-base" : "mt-5 text-sm",
      )}
    >
      <p role="status">
        {hasVoted && !poll.closed ? (
          <span className="text-foreground font-medium">
            {t("poll.thanks")}{" "}
          </span>
        ) : null}
        {poll.totalVotes === 0
          ? poll.closed
            ? t("poll.votes", { count: 0 })
            : t("poll.first")
          : // Out of the people who could answer, never out of the whole server.
            poll.memberCount > 0
            ? t("poll.votesOfMembers", {
                count: poll.totalVotes,
                members: poll.memberCount,
              })
            : t("poll.votes", { count: poll.totalVotes })}
      </p>
      {timeLeft ? <span>{timeLeft}</span> : null}
    </div>
  );

  return (
    <div
      className={cn(
        wide &&
          "lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-16 xl:gap-x-24",
        wide &&
          !plain &&
          "dark umbra-night dark:bg-card! rounded-3xl p-6 sm:p-10 lg:p-12",
      )}
    >
      <div>
        <p
          className={cn(
            "text-sm",
            wide ? "text-primary font-medium" : "text-muted-foreground",
          )}
        >
          {t("section.poll")}
        </p>
        <p
          className={cn(
            "mt-2 text-balance",
            wide ? "umbra-heading-1" : "umbra-heading-3",
          )}
        >
          {poll.question}
        </p>
      </div>

      <div
        className={cn(
          "space-y-2.5",
          wide
            ? "mt-7 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-center"
            : "mt-6",
        )}
        role={poll.closed ? "list" : "radiogroup"}
        aria-label={poll.question}
      >
        {poll.options.map((option, index) => {
          const own = poll.votedOptionId === option.id;
          const share = Math.round(option.share * 100);
          const inside = (
            <>
              {/* The row is its own bar, so the result lands where the answer
                  was pressed rather than on a second line under it. */}
              {showResults ? (
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-0 origin-left transition-transform duration-500 ease-out-quint",
                    justVoted && "umbra-fill",
                    own
                      ? "bg-primary/45 night:bg-foreground/24"
                      : "bg-foreground/10",
                  )}
                  style={{ transform: `scaleX(${share / 100})` }}
                />
              ) : null}
              <span
                className={cn(
                  "relative min-w-0 flex-1",
                  wide ? "text-lg leading-snug" : "text-base leading-snug",
                  own && "font-semibold",
                )}
              >
                {option.label}
              </span>
              {own ? (
                <CheckIcon className="night:text-primary relative size-5" />
              ) : null}
              {showResults ? (
                <span
                  className={cn(
                    "relative text-lg font-semibold tabular-nums",
                    !own && "text-muted-foreground",
                  )}
                >
                  {formatPercent(option.share, locale)}
                </span>
              ) : null}
            </>
          );
          const row = cn(
            showResults ? "bg-foreground/6" : "bg-card",
            "relative flex w-full items-center gap-3 overflow-hidden rounded-xl text-left ring-inset",
            wide ? "min-h-16 px-5 py-3" : "min-h-14 px-4 py-2.5",
          );

          if (poll.closed)
            return (
              <div key={option.id} role="listitem" className={row}>
                {inside}
              </div>
            );
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={own}
              tabIndex={index === tabStop ? 0 : -1}
              ref={(node) => {
                options.current[index] = node;
              }}
              onFocus={() => setFocused(index)}
              onClick={() => void vote(option.id)}
              onKeyDown={(event) => onOptionKeyDown(event, index)}
              className={cn(
                row,
                "hover:bg-foreground/12 active:bg-foreground/16 focus-visible:outline-ring transition-colors outline-2 outline-offset-2 outline-transparent",
                own
                  ? "ring-primary ring-2"
                  : "ring-foreground/20 hover:ring-foreground/40 ring-1",
              )}
            >
              {inside}
            </button>
          );
        })}
      </div>

      {standing}
    </div>
  );
}

function timeLeftLabel(
  poll: PollView,
  daysLeft: number | null,
  t: Translator,
): string {
  if (poll.closed) return t("poll.closed");
  if (daysLeft === null) return "";
  if (daysLeft <= 0) return t("poll.closed");
  if (daysLeft === 1) return t("poll.endsToday");
  return t("poll.daysLeft", { count: daysLeft });
}
