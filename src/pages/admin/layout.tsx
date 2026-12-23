import { Suspense } from "react";
import { Outlet } from "react-router";

import { useRead } from "@/client/query";
import { useAccount } from "@/client/shell";
import { AdminShell } from "@/components/admin/admin-shell";
import { SiteHeader } from "@/components/site-header";

/**
 * The administration side.
 *
 * The member pages are a place to look at things; this is a desk. It keeps the
 * site header, so the bell, the theme and the way home stay where they always
 * are, and adds a column of sections carrying what is waiting behind each one.
 *
 * The counts are read here, once, and stay true because every write on these
 * screens reads everything on it again. Access is not decided here: the document
 * is not served to a member, and every read of this side checks for itself.
 */
export default function AdminLayout() {
  const isAdmin = useAccount().role === "admin";

  return (
    <>
      <SiteHeader full />
      <Suspense fallback={null}>
        <Workspace isAdmin={isAdmin} />
      </Suspense>
    </>
  );
}

function Workspace({ isAdmin }: { isAdmin: boolean }) {
  const counts = useRead("admin/shell");

  return (
    <AdminShell counts={counts} isAdmin={isAdmin}>
      <Outlet />
    </AdminShell>
  );
}
