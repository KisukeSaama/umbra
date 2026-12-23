import {
  buildSearchUrl,
  isValidSearchUrl,
  searchQuery,
  type SearchSiteConfig,
  type SearchSiteParam,
  type SearchTarget,
} from "@/lib/search-sites";

/**
 * Reading a search page off the address of one of its results.
 *
 * Nobody should have to know what an argument is to add a site. Somebody
 * searches for a film there, copies the address, and this says which part is
 * the film and which parts never change. It is a guess and is shown as one:
 * the form lets another part be named instead.
 */

export type DetectedSite = {
  /** The page without what was searched and without the parts listed below. */
  url: string;
  /** The parts of the address, in the order it writes them. */
  args: SearchSiteParam[];
  /** The one carrying the search, `null` when nothing in it looks like one. */
  queryParam: string | null;
  /** What to call the site until somebody says otherwise. */
  name: string;
};

/** What a search box calls its field, the most telling first. */
const SEARCH_NAMES = [
  "q",
  "query",
  "search",
  "keyword",
  "keywords",
  "searchterm",
  "search_query",
  "searchword",
  "term",
  "terms",
  "recherche",
  "text",
  "s",
  "nm",
  "k",
  "name",
  "title",
  "titre",
  "w",
  "words",
];

/** Settings of the page, which carry a word but never the one searched. */
const SETTING =
  /^(sort|order|orderby|dir|direction|cat|cats|category|categories|c|type|lang|language|locale|view|mode|filter|filters|do|action|tab|status|page|limit|per_?page|f|u|user|fmt|format|submit|btn\w*)$/i;

/** Where in the results somebody was, and who sent them: not the site's. */
const PASSING =
  /^(utm_\w+|fbclid|gclid|ref|page|paged|offset|start|sid|session)$/i;

function scoreOf({ key, value }: SearchSiteParam): number {
  const name = key.toLowerCase().replace(/\[\]$/, "");
  const known = SEARCH_NAMES.indexOf(name);
  if (known !== -1) return 100 - known;
  if (/search|query|keyword|recherche/.test(name)) return 60;
  if (SETTING.test(name)) return 0;
  // An unknown name still gives itself away by what it holds: words, where a
  // setting holds a number or a flag.
  if (/^(true|false|on|off|yes|no|asc|desc|all)?$/i.test(value)) return 0;
  if (/\s/.test(value)) return 40;
  return /^\p{L}{3,}$/u.test(value) ? 20 : 0;
}

/**
 * Null when the text is not an address at all. An address without any argument
 * is still answered, with nothing in it: the form then asks for one.
 */
export function detectSearchSite(pasted: string): DetectedSite | null {
  const trimmed = pasted.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const full = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  if (!isValidSearchUrl(full)) return null;

  const url = new URL(full);
  if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;

  const all = [...url.searchParams].map(([key, value]) => ({ key, value }));
  const repeated = new Set(
    all
      .map(({ key }) => key)
      .filter((key, index, keys) => keys.indexOf(key) !== index),
  );
  const args = all.filter(
    ({ key, value }) =>
      key !== "" &&
      !repeated.has(key) &&
      !(PASSING.test(key) && !/^\p{L}{4,}$/u.test(value)),
  );

  // A site holds one value per name, so a box ticked twice (`cat[]=1&cat[]=2`)
  // stays in the address, which is kept as it is.
  const kept = new URLSearchParams();
  for (const { key, value } of all)
    if (repeated.has(key)) kept.append(key, value);
  url.search = kept.toString();
  url.hash = "";

  const best = args.reduce<{ key: string; score: number } | null>(
    (found, arg) => {
      const score = scoreOf(arg);
      return score > 0 && (!found || score > found.score)
        ? { key: arg.key, score }
        : found;
    },
    null,
  );

  return {
    url: url.toString(),
    args,
    queryParam: best?.key ?? null,
    name: siteName(url.hostname),
  };
}

/** `www.my-site.co.uk` as somebody would say it: "My site". */
function siteName(hostname: string): string {
  if (/^[\d.]+$/.test(hostname) || !hostname.includes(".")) return hostname;
  const parts = hostname.replace(/^www\d?\./, "").split(".");
  const ending =
    parts.length > 2 && /^(co|com|org|net|gov|ac)$/.test(parts.at(-2) ?? "")
      ? 2
      : 1;
  const word = (parts.slice(0, -ending).at(-1) ?? hostname).replace(/-/g, " ");
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * The address of one search, cut around the words searched, so a screen can
 * set them apart from what never changes. Null when it cannot be opened.
 */
export function searchUrlParts(
  site: SearchSiteConfig,
  target: SearchTarget,
): { url: string; before: string; terms: string; after: string } | null {
  if (!site.queryParam.trim()) return null;
  const url = buildSearchUrl(site, target);
  if (!url) return null;

  const terms = searchQuery(target);
  const written = new URLSearchParams([[site.queryParam, terms]]).toString();
  const at = Math.max(url.indexOf(`?${written}`), url.indexOf(`&${written}`));
  if (at === -1) return { url, before: url, terms: "", after: "" };

  const from = at + 1 + written.indexOf("=") + 1;
  return {
    url,
    before: url.slice(0, from).replace(/^https?:\/\/(www\.)?/, ""),
    terms,
    after: url.slice(at + 1 + written.length),
  };
}
