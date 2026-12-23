import { describe, expect, it } from "vitest";

import type { PollView } from "@/lib/domain/polls";
import {
  isWithinRetention,
  monthEnd,
  monthKey,
  monthName,
  monthsBack,
  monthStart,
} from "@/lib/months";
import { splitFront, splitLong } from "@/lib/note-text";
import { applyVote, pollOutcome } from "@/lib/votes";

function poll(votes: number[], own: number | null = null): PollView {
  const total = votes.reduce((sum, count) => sum + count, 0);
  return {
    id: "p",
    question: "?",
    active: true,
    closed: false,
    endsAt: null,
    totalVotes: total,
    memberCount: 10,
    votedOptionId: own === null ? null : `o${own}`,
    options: votes.map((count, index) => ({
      id: `o${index}`,
      label: `Option ${index}`,
      votes: count,
      share: total > 0 ? count / total : 0,
    })),
  };
}

describe("a vote shown before the server answers", () => {
  it("adds a person the first time", () => {
    const after = applyVote(poll([1, 0]), "o1");
    expect(after).toMatchObject({ totalVotes: 2, votedOptionId: "o1" });
    expect(after.options.map((option) => option.share)).toEqual([0.5, 0.5]);
  });

  it("moves a vote without counting the person twice", () => {
    const after = applyVote(poll([2, 1], 0), "o1");
    expect(after.totalVotes).toBe(3);
    expect(after.options.map((option) => option.votes)).toEqual([1, 2]);
  });

  it("does nothing when the same answer is pressed again", () => {
    const before = poll([1, 0], 0);
    expect(applyVote(before, "o0")).toBe(before);
  });
});

describe("what a closed question came to", () => {
  it("names the winner and the rest in order", () => {
    const { winners, others } = pollOutcome(poll([1, 4, 2]));
    expect(winners.map((option) => option.id)).toEqual(["o1"]);
    expect(others.map((option) => option.id)).toEqual(["o2", "o0"]);
  });

  it("keeps a tie as a tie, and finds no winner without votes", () => {
    expect(pollOutcome(poll([2, 2, 0])).winners).toHaveLength(2);
    expect(pollOutcome(poll([0, 0])).winners).toEqual([]);
  });
});

describe("cutting a note", () => {
  const long = "Une phrase assez longue pour compter. ".repeat(8).trim();

  it("sets a short note whole on the picture", () => {
    expect(splitFront("Un.\n\nDeux.")).toEqual({
      over: "Un.\n\nDeux.",
      below: null,
    });
  });

  it("carries on below without repeating the first paragraph", () => {
    expect(splitFront(`Un.\n\n${long}`)).toEqual({ over: "Un.", below: long });
  });

  it("keeps a list or a long opening off the picture", () => {
    expect(splitFront("- a\n- b").over).toBeNull();
    expect(splitFront(long)).toEqual({ over: null, below: long });
    expect(splitFront("")).toEqual({ over: null, below: null });
  });

  it("reads a short note in full and folds a long one", () => {
    expect(splitLong("Court.")).toEqual({ lead: "Court.", rest: null });
    expect(splitLong(`${long}\n\n${long}`)).toEqual({ lead: long, rest: long });
    // One long paragraph has nowhere to be cut, so it stands.
    expect(splitLong(`${long} ${long}`).rest).toBeNull();
  });

  it("never cuts inside a fenced block", () => {
    const fence = "```\na\n\nb\n```";
    const { lead, rest } = splitLong(`${long}\n\n${fence}\n\n${long}`);
    expect(lead).toBe(long);
    expect(rest).toBe(`${fence}\n\n${long}`);
  });
});

describe("months", () => {
  it("covers a month to its last instant, over a year's end", () => {
    expect(monthKey(monthStart("2026-12"))).toBe("2026-12");
    expect(monthKey(monthEnd("2026-12"))).toBe("2027-01");
    expect(monthsBack(new Date(2027, 0, 31), 2)).toEqual([
      "2027-01",
      "2026-12",
    ]);
  });

  it("only counts a month whose arrivals are all still there", () => {
    const now = new Date(2026, 11, 23);
    expect(isWithinRetention("2026-12", now)).toBe(true);
    expect(isWithinRetention("2026-11", now)).toBe(false);
  });

  it("says the year only when it is another one", () => {
    const now = new Date(2027, 0, 5);
    expect(monthName("2027-01", "fr", now)).toEqual({
      month: "Janvier",
      year: null,
    });
    expect(monthName("2026-12", "en", now)).toEqual({
      month: "December",
      year: "2026",
    });
  });
});
