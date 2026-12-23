"use client";

import { useId, useState } from "react";
import { SearchSiteButtons } from "@/components/admin/search-site-buttons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslator } from "@/lib/i18n/client";
import {
  searchableTitle,
  searchLinksFor,
  type SearchSiteView,
} from "@/lib/search-sites";
import { storageSearchTitle } from "@/lib/storage-search";

/** Remounted on navigation so an edited query never follows another folder. */
export function StorageSearch({
  path,
  sites,
}: {
  path: string[];
  sites: SearchSiteView[];
}) {
  const t = useTranslator();
  const id = useId();
  const [title, setTitle] = useState(() => storageSearchTitle(path));
  // A shelf is not a title, and an empty box would ask for one.
  if (sites.length === 0 || storageSearchTitle(path) === "") return null;
  const links = searchableTitle(title)
    ? searchLinksFor(sites, { kind: "tv", title })
    : [];
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 max-sm:w-full">
      <Label htmlFor={id} className="sr-only">
        {t("admin.storage.searchTitle")}
      </Label>
      <Input
        id={id}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        className="h-8 sm:w-72 pointer-coarse:h-10"
        autoComplete="off"
      />
      <SearchSiteButtons links={links} />
    </div>
  );
}
