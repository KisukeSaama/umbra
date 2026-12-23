import { describe, expect, it } from "vitest";

import { daylight, isNightAt } from "@/lib/sun";

const PARIS = { latitude: 48.86, longitude: 2.35 };
const MINUTE = 60_000;

/** Solar noon in Paris, less and plus half the length of the day, in UTC. */
const DAYS = [
  ["2026-03-20T00:00Z", "2026-03-20T05:53Z", "2026-03-20T18:03Z"],
  ["2026-06-21T00:00Z", "2026-06-21T03:47Z", "2026-06-21T19:58Z"],
  ["2026-12-21T00:00Z", "2026-12-21T07:41Z", "2026-12-21T15:56Z"],
] as const;

describe("daylight", () => {
  it.each(DAYS)("finds the sunrise and the sunset of %s", (from, up, down) => {
    const { night, turns } = daylight(Date.parse(from), PARIS, 1);
    expect(night).toBe(true);
    expect(turns).toHaveLength(2);
    expect(Math.abs(turns[0] - Date.parse(up))).toBeLessThan(3 * MINUTE);
    expect(Math.abs(turns[1] - Date.parse(down))).toBeLessThan(3 * MINUTE);
  });

  it("covers two weeks, one sunrise and one sunset a day", () => {
    const { turns } = daylight(Date.parse("2026-12-23T12:00Z"), PARIS);
    expect(turns).toHaveLength(28);
    expect(turns).toEqual([...turns].sort((a, b) => a - b));
  });

  it("has nothing to turn where the sun does not set, or does not rise", () => {
    const tromso = { latitude: 69.65, longitude: 18.96 };
    expect(daylight(Date.parse("2026-06-21T00:00Z"), tromso, 3)).toEqual({
      night: false,
      turns: [],
    });
    expect(daylight(Date.parse("2026-12-21T12:00Z"), tromso, 3)).toEqual({
      night: true,
      turns: [],
    });
  });
});

describe("isNightAt", () => {
  it("turns over at each sunrise and sunset", () => {
    const sun = { night: false, turns: [100, 200] };
    expect([99, 100, 199, 200].map((at) => isNightAt(sun, at))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });
});
