import { useQuery } from "@tanstack/react-query";
import { Outlet } from "react-router";

import { readQuery } from "@/client/query";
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
 * screens reads everything on it again. The frame does not wait for them: a zero
 * is not drawn, so they only appear. Access is not decided here: the document
 * is not served to a member, and every read of this side checks for itself.
 */
export default function AdminLayout() {
  const isAdmin = useAccount().role === "admin";

  return (
    <>
      <SiteHeader full />
      <Workspace isAdmin={isAdmin} />
    </>
  );
}

const UNCOUNTED = {
  requests: 0,
  reports: 0,
  episodes: 0,
  drafts: 0,
  failingJobs: 0,
};

function Workspace({ isAdmin }: { isAdmin: boolean }) {
  const { data } = useQuery(readQuery("admin/shell"));
  const counts = data ?? UNCOUNTED;

  return (
    <AdminShell counts={counts} isAdmin={isAdmin}>
      <Outlet />
    </AdminShell>
  );
}
