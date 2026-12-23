import { describe, expect, it } from "vitest";

import {
  DEFAULT_SOUND,
  parseSound,
  reportedSound,
  soundToKeep,
} from "@/lib/player-sound";

describe("the sound of a trailer", () => {
  it("starts at half volume when nothing usable was kept", () => {
    expect(DEFAULT_SOUND).toEqual({ volume: 50, muted: false });
    for (const kept of [null, "", "loud", "80", '{"volume":400,"muted":false}'])
      expect(parseSound(kept)).toEqual(DEFAULT_SOUND);
  });

  it("comes back as it was left", () => {
    const left = { volume: 35, muted: true };
    expect(parseSound(JSON.stringify(left))).toEqual(left);
  });

  it("is read from the player's messages, and only from those with one", () => {
    expect(
      reportedSound(
        '{"event":"infoDelivery","info":{"muted":false,"volume":72}}',
      ),
    ).toEqual({ volume: 72, muted: false });
    expect(reportedSound('{"event":"onReady","info":null}')).toBeNull();
    expect(
      reportedSound('{"event":"infoDelivery","info":{"currentTime":3}}'),
    ).toBeNull();
    expect(reportedSound({ info: { volume: 1, muted: false } })).toBeNull();
  });

  it("keeps the last audible volume under a slider pulled to nothing", () => {
    expect(
      soundToKeep({ volume: 0, muted: false }, { volume: 60, muted: false }),
    ).toEqual({ volume: 60, muted: true });
  });
});
