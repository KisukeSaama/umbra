import { describe, expect, it, vi } from "vitest";

import { shared } from "@/lib/shared-read";

describe("an answer shared by everybody", () => {
  it("is read once while it lasts, however many ask together", async () => {
    let now = 0;
    const read = vi.fn(async () => now);
    const ask = shared(30, read, () => now);

    expect(await Promise.all([ask(), ask()])).toEqual([0, 0]);
    now = 29;
    expect(await ask()).toBe(0);
    now = 30;
    expect(await ask()).toBe(30);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("does not keep a failure", async () => {
    const read = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValue("up");
    const ask = shared(1000, read);
    await expect(ask()).rejects.toThrow("down");
    expect(await ask()).toBe("up");
  });
});
