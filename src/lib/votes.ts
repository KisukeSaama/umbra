import type { PollView } from "@/lib/domain/polls";

/**
 * The question once this member's vote sits on `optionId`.
 *
 * Pure, so the card can show the split the moment an option is pressed, before
 * the server has answered, and the arithmetic is testable without either. A
 * vote that moves changes two options and never the total: the tally counts
 * people.
 */
export function applyVote(poll: PollView, optionId: string): PollView {
  const from = poll.votedOptionId;
  if (from === optionId) return poll;

  const totalVotes = from === null ? poll.totalVotes + 1 : poll.totalVotes;
  return {
    ...poll,
    votedOptionId: optionId,
    totalVotes,
    options: poll.options.map((option) => {
      const votes =
        option.votes +
        (option.id === optionId ? 1 : 0) -
        (option.id === from ? 1 : 0);
      return {
        ...option,
        votes,
        share: totalVotes > 0 ? votes / totalVotes : 0,
      };
    }),
  };
}

/**
 * What a closed question came to: the options that won, more than one when
 * they tie, and the ones behind them. Nobody wins a question nobody answered.
 */
export function pollOutcome(poll: PollView): {
  winners: PollView["options"];
  others: PollView["options"];
} {
  const most = Math.max(0, ...poll.options.map((option) => option.votes));
  if (most === 0) return { winners: [], others: poll.options };
  return {
    winners: poll.options.filter((option) => option.votes === most),
    others: poll.options
      .filter((option) => option.votes < most)
      .sort((a, b) => b.votes - a.votes),
  };
}
