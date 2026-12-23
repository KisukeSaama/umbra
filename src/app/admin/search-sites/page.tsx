import type { Metadata } from "next";

import { SearchSitePanel } from "@/components/admin/search-site-panel";
import { requireStaffPage } from "@/lib/auth/session";
import { listRequests } from "@/lib/domain/requests";
import { listSearchSites } from "@/lib/domain/search-sites";
import { getTranslator } from "@/lib/i18n/server";
import { REQUEST_STAGE_STATUSES } from "@/lib/queue";
import { SEARCH_SAMPLES } from "@/lib/search-sites";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("meta.admin", { section: t("admin.nav.searchSites") }) };
}

/**
 * Where the search pages are written down.
 *
 * Configuration and nothing else: Umbra never opens these pages itself, it
 * builds the link the requests and the reports carry. The addresses are shown
 * with the title that has been waiting the longest to be added, so trying one
 * is a search the staff had to make anyway.
 */
export default async function AdminSearchSitesPage() {
  await requireStaffPage();
  const [sites, [wanted]] = await Promise.all([
    listSearchSites(),
    listRequests(REQUEST_STAGE_STATUSES.doing, { limit: 1, offset: 0 }),
  ]);
  const example = wanted
    ? {
        kind: wanted.media.kind,
        title: wanted.media.title,
        year: wanted.media.year,
      }
    : SEARCH_SAMPLES[0];
  return <SearchSitePanel sites={sites} example={example} />;
}
