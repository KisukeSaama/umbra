import { describe, expect, it } from "vitest";

import { runSchema } from "@/server/routes/admin/jobs/run/schema";
import { paceOf } from "@/lib/jobs/pace";

const NOW = new Date("2026-12-23T12:00:00Z");
const ago = (...minutes: number[]) =>
  minutes.map((value) => new Date(NOW.getTime() - value * 60_000));
const inMinutes = (date: Date | null) =>
  date && Math.round((date.getTime() - NOW.getTime()) / 60_000);

describe("the pace of the passes", () => {
  it("reads the interval from the usual gap", () => {
    const pace = paceOf(ago(18, 48, 78, 108, 138), NOW);
    expect(inMinutes(pace.nextAt)).toBe(12);
    expect(pace.stalled).toBe(false);
  });

  it("is not moved by a pass started by hand", () => {
    expect(inMinutes(paceOf(ago(5, 18, 48, 78, 108, 138), NOW).nextAt)).toBe(
      12,
    );
  });

  it("says nothing without enough of a past, or once the time has gone", () => {
    expect(paceOf(ago(18, 48), NOW)).toEqual({ nextAt: null, stalled: false });
    expect(paceOf([], NOW).nextAt).toBeNull();
    expect(paceOf(ago(35, 65, 95, 125, 155), NOW)).toEqual({
      nextAt: null,
      stalled: false,
    });
  });

  it("notices that they have stopped", () => {
    expect(paceOf(ago(300, 330, 360, 390, 420), NOW).stalled).toBe(true);
  });
});

describe("what the run route accepts", () => {
  it("takes a known step, or none for the whole cycle", () => {
    expect(runSchema.parse({})).toEqual({});
    expect(runSchema.parse({ job: "housekeeping" }).job).toBe("housekeeping");
    expect(runSchema.safeParse({ job: "sync-cycle" }).success).toBe(false);
    expect(runSchema.safeParse({ job: "rm" }).success).toBe(false);
  });
});
