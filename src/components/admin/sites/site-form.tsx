"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { BIG_BUTTON } from "@/components/admin/page-action";
import { SearchedAddress } from "@/components/admin/sites/searched-address";
import { request, requestError } from "@/components/client-api";
import {
  CloseIcon,
  ExternalLinkIcon,
  PlusIcon,
  SpinnerIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslator } from "@/lib/i18n/client";
import { detectSearchSite, searchUrlParts } from "@/lib/search-site-detect";
import {
  buildSearchUrl,
  type SearchSiteView,
  type SearchTarget,
} from "@/lib/search-sites";
import { cn } from "@/lib/utils";

/** One part of the address, with a key of its own so a row keeps its caret. */
type Part = { row: number; key: string; value: string };

/** The word an existing site is shown with, short and plainly a search. */
const WORD: SearchTarget = { kind: "tv", title: "dune" };

/**
 * A site, from the address of a search made on it.
 *
 * Whoever adds one searches for a film there and pastes what the address bar
 * says. Umbra reads which part is the film and which never change, and shows
 * its reading as a list where another part can be pointed at, renamed, added
 * or taken out: correcting a guess asks for no vocabulary, and somebody who
 * has some can still write the whole of it by hand.
 */
export function SiteForm({
  site,
  example,
  onDone,
  cancellable,
}: {
  /** Creation when absent, correction otherwise. */
  site?: SearchSiteView;
  example: SearchTarget;
  onDone: () => void;
  cancellable: boolean;
}) {
  const t = useTranslator();
  const router = useRouter();
  const rows = useRef(0);
  const toPart = (part: { key: string; value: string }): Part => ({
    ...part,
    row: rows.current++,
  });

  const [pasted, setPasted] = useState(() =>
    site ? (buildSearchUrl(site, WORD) ?? site.url) : "",
  );
  const [url, setUrl] = useState(site?.url ?? "");
  const [name, setName] = useState(site?.name ?? "");
  // A name somebody typed is theirs; one read off the address follows it.
  const [named, setNamed] = useState(Boolean(site));
  const [parts, setParts] = useState<Part[]>(() =>
    site
      ? [...site.params, { key: site.queryParam, value: WORD.title }].map(
          (part, row) => ({ ...part, row: -1 - row }),
        )
      : [],
  );
  const [searched, setSearched] = useState<number | null>(
    site ? -1 - site.params.length : null,
  );
  const [busy, setBusy] = useState(false);

  function read(text: string) {
    setPasted(text);
    const found = detectSearchSite(text);
    if (!found) {
      setUrl("");
      return;
    }
    const next = found.args.map(toPart);
    // What was pointed at by hand stays pointed at while the address is only
    // being corrected around it.
    const before = parts.find(({ row }) => row === searched)?.key;
    const chosen =
      next.find(({ key }) => key === before) ??
      next.find(({ key }) => key === found.queryParam);
    setUrl(found.url);
    setParts(next);
    setSearched(chosen?.row ?? null);
    if (!named) setName(found.name);
  }

  const change = (row: number, values: Partial<Part>) =>
    setParts((current) =>
      current.map((part) => (part.row === row ? { ...part, ...values } : part)),
    );

  const queryParam =
    parts.find(({ row }) => row === searched)?.key.trim() ?? "";
  const params = parts
    .filter(({ row, key }) => row !== searched && key.trim())
    .map(({ key, value }) => ({ key, value }));
  const preview = url
    ? searchUrlParts({ name, url, queryParam, params }, example)
    : null;
  const id = (field: string) => `search-site-${site?.id ?? "new"}-${field}`;

  async function save() {
    if (!preview || !name.trim() || busy) return;
    setBusy(true);
    try {
      await request(
        site ? `/api/admin/search-sites/${site.id}` : "/api/admin/search-sites",
        {
          method: site ? "PATCH" : "POST",
          body: { name, url, queryParam, params },
        },
      );
      toast.success(t("admin.searchSites.saved"));
      onDone();
      router.refresh();
    } catch (error) {
      toast.error(requestError(t, error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={id("url")}>{t("admin.searchSites.url")}</Label>
        <Input
          id={id("url")}
          value={pasted}
          autoFocus={!site}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="https://site.tld/search?cat=5&q=dune"
          aria-invalid={(pasted.length > 8 && !url) || undefined}
          aria-describedby={site ? undefined : id("url-hint")}
          className="pointer-coarse:h-11"
          onChange={(event) => read(event.target.value)}
        />
        {site ? null : (
          <p id={id("url-hint")} className="text-muted-foreground text-sm">
            {t("admin.searchSites.urlHint")}
          </p>
        )}
      </div>

      {url ? (
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-medium">
              {t("admin.searchSites.parts")}
            </legend>
            {searched === null ? (
              <p className="text-destructive mb-3 text-sm">
                {t("admin.searchSites.unfound")}
              </p>
            ) : null}
            <ul className="space-y-2">
              {parts.map((part) => {
                const on = part.row === searched;
                return (
                  <li
                    key={part.row}
                    className={cn(
                      "flex items-center gap-2 rounded-lg p-1.5 ring-1 transition-colors",
                      on
                        ? "bg-primary/8 ring-primary/50 night:bg-foreground/8 night:ring-primary"
                        : "ring-border",
                    )}
                  >
                    <label className="flex cursor-pointer items-center pl-1.5 pointer-coarse:min-h-11 pointer-coarse:pl-2.5">
                      <input
                        type="radio"
                        name={id("searched")}
                        checked={on}
                        onChange={() => setSearched(part.row)}
                        className="accent-primary focus-visible:outline-ring size-4 outline-offset-2"
                      />
                      <span className="sr-only">
                        {t("admin.searchSites.searched")}: {part.key}
                      </span>
                    </label>
                    <Input
                      value={part.key}
                      aria-label={t("admin.searchSites.paramKey")}
                      placeholder={t("admin.searchSites.paramKey")}
                      spellCheck={false}
                      className="h-8 w-20 shrink-0 border-transparent bg-transparent sm:w-36"
                      onChange={(event) =>
                        change(part.row, { key: event.target.value })
                      }
                    />
                    <span aria-hidden className="text-muted-foreground">
                      =
                    </span>
                    {on ? (
                      <span className="min-w-0 flex-1 truncate px-3 text-sm font-medium">
                        {t("admin.searchSites.searched")}
                      </span>
                    ) : (
                      <Input
                        value={part.value}
                        aria-label={t("admin.searchSites.paramValue")}
                        placeholder={t("admin.searchSites.paramValue")}
                        spellCheck={false}
                        className="h-8 min-w-0 flex-1 border-transparent bg-transparent"
                        onChange={(event) =>
                          change(part.row, { value: event.target.value })
                        }
                      />
                    )}
                    {on ? null : (
                      <span className="text-muted-foreground text-xs whitespace-nowrap max-sm:hidden">
                        {t("admin.searchSites.fixed")}
                      </span>
                    )}
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="bg-transparent inset-ring-0 pointer-coarse:size-11"
                      aria-label={`${t("admin.searchSites.removeParam")} ${part.key}`}
                      onClick={() => {
                        setParts((current) =>
                          current.filter(({ row }) => row !== part.row),
                        );
                        if (on) setSearched(null);
                      }}
                    >
                      <CloseIcon />
                    </Button>
                  </li>
                );
              })}
            </ul>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={cn("pointer-coarse:h-11", parts.length > 0 && "mt-3")}
              onClick={() => {
                const part = toPart({ key: "", value: "" });
                setParts((current) => [...current, part]);
                if (searched === null) setSearched(part.row);
              }}
            >
              <PlusIcon />
              {t("admin.searchSites.addParam")}
            </Button>
          </fieldset>

          <div className="min-w-0 space-y-6">
            <div className="space-y-1.5">
              <Label htmlFor={id("name")}>{t("admin.searchSites.name")}</Label>
              <Input
                id={id("name")}
                value={name}
                maxLength={60}
                className="pointer-coarse:h-11"
                onChange={(event) => {
                  setName(event.target.value);
                  setNamed(event.target.value !== "");
                }}
              />
            </div>
            {preview ? (
              <div>
                <p className="mb-1.5 text-sm font-medium">
                  {t("admin.searchSites.opens")}
                </p>
                <SearchedAddress parts={preview} fallback={url} />
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3 pointer-coarse:h-11"
                  render={
                    <a
                      href={preview.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                >
                  <ExternalLinkIcon />
                  {t("admin.searchSites.try")}
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="flex gap-2">
        <Button
          type="submit"
          size="lg"
          className={BIG_BUTTON}
          disabled={!preview || !name.trim() || busy}
        >
          {busy ? <SpinnerIcon /> : null}
          {t("common.save")}
        </Button>
        {cancellable ? (
          <Button
            type="button"
            size="lg"
            variant="ghost"
            className={BIG_BUTTON}
            disabled={busy}
            onClick={onDone}
          >
            {t("common.cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
