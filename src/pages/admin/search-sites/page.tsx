import type { PageProps } from "@/client/page";
import { AdminTitle } from "@/components/page-title";
import { SearchSitePanel } from "@/components/admin/search-site-panel";

/**
 * Where the search pages are written down.
 *
 * Configuration and nothing else: Umbra never opens these pages itself, it
 * builds the link the requests and the reports carry. The addresses are shown
 * with the title that has been waiting the longest to be added, so trying one
 * is a search the staff had to make anyway.
 */
export default function AdminSearchSitesPage({
  data,
}: PageProps<"admin/search-sites">) {
  return (
    <>
      <AdminTitle section="admin.nav.searchSites" />
      <SearchSitePanel sites={data.sites} example={data.example} />
    </>
  );
}
