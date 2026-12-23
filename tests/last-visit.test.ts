import { describe, expect, it } from "vitest";

import { isQuiet, lastVisit } from "@/lib/last-visit";

const now = new Date("2026-12-23T12:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);

describe("how long ago somebody came", () => {
  it("says it in one unit", () => {
    const say = (days: number) =>
      lastVisit(ago(days), "fr", now).replace(/\s/g, " ");
    expect(say(3 / 24)).toBe("Il y a 3 h");
    expect(say(1)).toBe("Hier");
    expect(say(9)).toBe("Il y a 9 jours");
    expect(say(38)).toBe("Il y a 5 semaines");
    expect(say(217)).toBe("Il y a 7 mois");
    expect(say(800)).toBe("Il y a 2 ans");
  });

  it("never speaks of the future", () => {
    expect(lastVisit(ago(-1), "en", now)).toBe("1 min. ago");
  });

  it("calls half a year quiet", () => {
    expect(isQuiet(ago(180), now)).toBe(false);
    expect(isQuiet(ago(190), now)).toBe(true);
  });
});
