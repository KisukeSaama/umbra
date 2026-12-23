import { describe, expect, it } from "vitest";

import { detectSearchSite, searchUrlParts } from "@/lib/search-site-detect";

const searched = (url: string) => detectSearchSite(url)?.queryParam;

describe("reading a site off a pasted address", () => {
  it("tells the searched word from what never changes", () => {
    expect(detectSearchSite("https://site.tld/search?cat=5&q=dune")).toEqual({
      url: "https://site.tld/search",
      args: [
        { key: "cat", value: "5" },
        { key: "q", value: "dune" },
      ],
      queryParam: "q",
      name: "Site",
    });
  });

  it("accepts an address copied without its scheme", () => {
    expect(
      detectSearchSite(" www.my-site.co.uk/find?query=dune "),
    ).toMatchObject({
      url: "https://www.my-site.co.uk/find",
      queryParam: "query",
      name: "My site",
    });
  });

  it("knows the field by its name, even empty or full of figures", () => {
    expect(searched("https://a.tld/?s=")).toBe("s");
    expect(searched("https://a.tld/?type=movie&term=1917")).toBe("term");
    expect(searched("https://a.tld/?tx_search[word]=dune&f=all")).toBe(
      "tx_search[word]",
    );
  });

  it("knows an unheard-of field by the words in it", () => {
    expect(searched("https://a.tld/i.php?do=search&zz=dune+part+two")).toBe(
      "zz",
    );
    expect(searched("https://a.tld/i.php?sort=seeders&zz=dune&x=2")).toBe("zz");
  });

  it("prefers a search name over a wordy setting", () => {
    expect(searched("https://a.tld/?category=movies&q=dune")).toBe("q");
  });

  it("says so when nothing looks like a search", () => {
    expect(
      detectSearchSite("https://a.tld/list?cat=5&sort=desc"),
    ).toMatchObject({ queryParam: null });
    expect(detectSearchSite("https://a.tld/search/dune")).toMatchObject({
      url: "https://a.tld/search/dune",
      args: [],
      queryParam: null,
    });
  });

  it("drops where the reader was in the results, and who sent them", () => {
    expect(
      detectSearchSite("https://a.tld/?q=dune&page=2&utm_source=x#top")?.args,
    ).toEqual([{ key: "q", value: "dune" }]);
  });

  it("keeps a name used twice in the address, where both survive", () => {
    expect(
      detectSearchSite("https://a.tld/s?c%5B%5D=1&c%5B%5D=2&q=dune"),
    ).toMatchObject({
      url: "https://a.tld/s?c%5B%5D=1&c%5B%5D=2",
      args: [{ key: "q", value: "dune" }],
    });
  });

  it("refuses what is not an address", () => {
    for (const text of ["", "dune", "dune part two", "javascript://a.b?q=1"])
      expect(detectSearchSite(text)).toBeNull();
  });
});

describe("the searched words in the address", () => {
  const site = {
    name: "Site",
    url: "https://www.site.tld/search",
    queryParam: "q",
    params: [{ key: "cat", value: "5" }],
  };

  it("cuts around them, written as they are read", () => {
    expect(
      searchUrlParts(site, {
        kind: "movie",
        title: "Dune: Part Two",
        year: 2024,
      }),
    ).toEqual({
      url: "https://www.site.tld/search?cat=5&q=Dune+Part+Two+2024",
      before: "site.tld/search?cat=5&q=",
      terms: "Dune Part Two 2024",
      after: "",
    });
  });

  it("finds them wherever the saved address puts them", () => {
    expect(
      searchUrlParts(
        { ...site, url: "https://site.tld/?q=x&z=1", params: [] },
        { kind: "tv", title: "Silo" },
      ),
    ).toMatchObject({ before: "site.tld/?q=", terms: "Silo", after: "&z=1" });
  });

  it("answers nothing for an address no browser should follow", () => {
    expect(
      searchUrlParts({ ...site, url: "site" }, { kind: "tv", title: "Silo" }),
    ).toBeNull();
  });
});
