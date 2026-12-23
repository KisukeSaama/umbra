import { beforeEach, describe, expect, it, vi } from "vitest";

import { cache, rememberReads, withRequest } from "@/lib/request-context";
import { createWeb } from "@/server/web";

const web = createWeb({
  template: async () =>
    '<html lang="%umbra:lang%"><script nonce="%umbra:nonce%">%umbra:first%</script><script type="application/json">%umbra:boot%</script></html>',
});

describe("the document", () => {
  beforeEach(() => {
    vi.stubEnv("DATABASE_URL", "postgres://nobody@localhost:1/none");
    vi.stubEnv("JANUS_URL", "https://janus.test");
    vi.stubEnv("JANUS_APPLICATION_ID", "2f1c1b9e-6c53-4c37-9d0e-0c8f6f3f9a11");
    vi.stubEnv("JANUS_API_KEY", "test");
    vi.stubEnv("SERVER_NAME", "</script>");
  });

  it.each(["/", "/admin", "/title/movie/603", "/polls", "/nowhere"])(
    "sends whoever has no session from %s to the sign-in screen",
    async (path) => {
      const response = await web.request(path);
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("/sign-in");
    },
  );

  it("speaks the language of the reader and names its only nonce", async () => {
    const response = await web.request("/sign-in", {
      headers: { "accept-language": "fr-FR,fr;q=0.9" },
    });
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<html lang="fr">');
    const nonce = /nonce="([^"]+)"/.exec(html)?.[1];
    expect(response.headers.get("content-security-policy")).toContain(
      `'nonce-${nonce}'`,
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");

    const again = await (await web.request("/sign-in")).text();
    expect(again).not.toContain(nonce);
  });

  it("never lets a value close the script it is written in", async () => {
    const html = await (await web.request("/sign-in")).text();
    expect(html.match(/<\/script>/g)).toHaveLength(2);
  });
});

describe("what a request remembers", () => {
  const read = vi.fn((key: string) => ({ key }));
  const remembered = cache(read);

  it("asks once per argument while a page is read, and every time otherwise", async () => {
    await withRequest(new Headers(), async () => {
      rememberReads();
      expect(remembered("a")).toBe(remembered("a"));
      expect(remembered("b")).not.toBe(remembered("a"));
    });
    expect(read).toHaveBeenCalledTimes(2);

    await withRequest(new Headers(), async () => {
      remembered("a");
      remembered("a");
    });
    expect(read).toHaveBeenCalledTimes(4);
  });
});
