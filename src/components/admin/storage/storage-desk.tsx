import { useRouter } from "@/client/navigation";
import { useCallback, useRef, useState } from "react";

import type { ExplorerVolume } from "@/components/admin/file-explorer";
import {
  StorageBrowser,
  type StorageAddress,
} from "@/components/admin/storage-browser";
import type { Doomed } from "@/components/admin/storage/delete-dialog";
import { AdminHeading } from "@/components/admin/heading";
import { TitleRanking } from "@/components/admin/storage/title-ranking";
import type { StorageNode } from "@/lib/db/schema";
import type { StorageTitle, StorageTitles } from "@/lib/domain/storage-reclaim";
import { useTranslator } from "@/lib/i18n/client";
import type { SearchSiteView } from "@/lib/search-sites";

/**
 * The ranking and the disk under it, sharing one address.
 *
 * A title is chosen above and looked into below, so the place the explorer
 * stands in belongs to neither of them. A deletion made in one is told to the
 * other for the same reason.
 */
export function StorageDesk({
  volumes,
  roots,
  titles,
  availableBytes,
  canDelete,
  searchSites,
}: {
  volumes: ExplorerVolume[];
  roots: StorageNode[];
  /** The first rows of the ranking, null before the disk was ever walked. */
  titles: StorageTitles | null;
  availableBytes: number;
  canDelete: boolean;
  searchSites: SearchSiteView[];
}) {
  const t = useTranslator();
  const router = useRouter();
  const explorer = useRef<HTMLElement>(null);

  // One volume needs no floor above it: there would be one row on it.
  const [address, setAddress] = useState<StorageAddress>({
    volume: volumes.length === 1 ? volumes[0].label : null,
    path: [],
  });
  // Bumped by a deletion made above, so the list below reads its folder again.
  const [version, setVersion] = useState(0);

  const show = useCallback((title: StorageTitle) => {
    setAddress({ volume: title.volume, path: [...title.path, title.name] });
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Tall enough to come to the top of the screen, however little the folder
    // holds. Only from here on: before that it is a screen of nothing to scroll.
    if (explorer.current)
      explorer.current.style.minHeight = "calc(100svh - 5rem)";
    explorer.current?.focus({ preventScroll: true });
    explorer.current?.scrollIntoView({
      block: "start",
      behavior: calm ? "auto" : "smooth",
    });
  }, []);

  function forget(gone: Doomed[]) {
    // Standing inside what was just deleted is standing nowhere.
    const over = gone.find(
      (one) =>
        one.volume === address.volume &&
        [...one.path, one.name].every((name, at) => address.path[at] === name),
    );
    if (over) setAddress({ volume: over.volume, path: over.path });
    setVersion((current) => current + 1);
    router.refresh();
  }

  return (
    <div className="space-y-14 sm:space-y-16">
      {titles ? (
        <TitleRanking
          initial={titles}
          availableBytes={availableBytes}
          canDelete={canDelete}
          searchSites={searchSites}
          onOpen={show}
          onDeleted={forget}
        />
      ) : null}

      <section
        ref={explorer}
        tabIndex={-1}
        aria-label={t("admin.storage.browse")}
        className="scroll-mt-[calc(var(--umbra-sticky-top)+1rem)] outline-none"
      >
        <AdminHeading title={t("admin.storage.browse")} />
        <StorageBrowser
          volumes={volumes}
          roots={roots}
          canDelete={canDelete}
          searchSites={searchSites}
          address={address}
          onNavigate={setAddress}
          version={version}
        />
      </section>
    </div>
  );
}
