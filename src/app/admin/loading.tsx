import { AdminSkeleton } from "@/components/admin/desk/skeleton";
import { LoadingRegion } from "@/components/skeletons";
import { getTranslator } from "@/lib/i18n/server";

/**
 * The admin column while a section is still reading from the database. The
 * shell above already draws the heading and the sidebar, so this is content
 * only.
 */
export default async function AdminLoading() {
  const t = await getTranslator();

  return (
    <LoadingRegion label={t("common.loading")}>
      <AdminSkeleton />
    </LoadingRegion>
  );
}
