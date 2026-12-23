import { AdminSkeleton } from "@/components/admin/desk/skeleton";
import { LoadingRegion } from "@/components/skeletons";
import { useTranslator } from "@/lib/i18n/client";

/**
 * The admin column while a section is still reading from the database. The
 * shell above already draws the heading and the sidebar, so this is content
 * only.
 */
export default function AdminLoading() {
  const t = useTranslator();

  return (
    <LoadingRegion label={t("common.loading")}>
      <AdminSkeleton />
    </LoadingRegion>
  );
}
