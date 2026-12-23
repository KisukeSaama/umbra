import type { Metadata } from "next";

import { RowActions } from "@/components/admin/row-actions";
import { StaffNote } from "@/components/admin/staff-note";
import { EmptyNote } from "@/components/empty-note";
import { AccountsIcon } from "@/components/icons";
import { Pagination } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import {
  countAccounts,
  listAccounts,
  STAFF_NOTE_MAX,
} from "@/lib/domain/accounts";
import { serverMemberCount } from "@/lib/domain/membership";
import { formatDate } from "@/lib/format";
import type { TranslationKey } from "@/lib/i18n";
import { requireStaffPage } from "@/lib/auth/session";
import { getI18n, getTranslator } from "@/lib/i18n/server";
import { paginate, parsePage, toSearchParams } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("meta.admin", { section: t("admin.nav.accounts") }) };
}

/** Accounts per page. One line each, so the page holds more than a queue does. */
const PER_PAGE = 30;

/**
 * Accounts.
 *
 * A Plex identity, a role, and nothing else: no e-mail, no profile, no
 * activity trail, no status. Access is not decided here: it follows the share
 * on plex.tv, checked at sign-in and by the membership sweep
 * (`docs/adr/0014-only-members-of-the-server.md`).
 *
 * An assistant reads this page and changes no role on it: knowing who is here
 * is part of helping, naming help is not. The buttons are not drawn for them
 * and the route behind those buttons asks for the administrator anyway.
 *
 * What is decided here is help. A member can be named an assistant, which
 * opens the workspace to them, and unnamed again. The
 * administrator is not on that list: there is one, decided by configuration,
 * and their own row carries no action at all.
 *
 * Both roles may keep a note on a row, a reminder of who a Plex name belongs
 * to. It grants nothing, so it is not the administrator's alone, and it is
 * read here and nowhere else. See `docs/adr/0020-staff-remember-who-is-who.md`.
 *
 * The list is read one page at a time: every row carries up to three buttons,
 * and a community of two hundred is six hundred of them on one screen. The
 * page asks for a count and for that page, so the rest never leaves the
 * database.
 */
export default async function AdminAccountsPage({
  searchParams,
}: PageProps<"/admin/accounts">) {
  // An assistant reads this page; only the administrator acts on it, here and
  // in the route behind the buttons.
  const actor = await requireStaffPage();
  const isAdmin = actor.role === "admin";
  const { t, locale } = await getI18n();

  const params = toSearchParams(await searchParams);
  // How many people have the server, against how many of them ever opened
  // Umbra. Counted by the membership sweep, so this page waits on no gateway.
  const [total, onServer] = await Promise.all([
    countAccounts(),
    serverMemberCount(),
  ]);
  const page = paginate(total, parsePage(params.get("page")), PER_PAGE);
  const accounts = await listAccounts({
    limit: page.perPage,
    offset: page.offset,
  });

  if (total === 0) {
    return <EmptyNote icon={AccountsIcon}>{t("common.empty")}</EmptyNote>;
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 empty:hidden">
        {onServer !== null ? (
          <p className="text-muted-foreground text-base">
            {t("admin.accounts.reach", { members: onServer, accounts: total })}
          </p>
        ) : null}
        <Pagination
          page={page}
          pathname="/admin/accounts"
          params={params}
          label={t("pagination.accounts")}
          compact
          className="ml-auto"
        />
      </div>

      <ul className="divide-border/70 border-border/70 divide-y border-y">
        {accounts.map((account) => (
          <li
            key={account.id}
            className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-base font-medium">
                <span className="truncate">{account.username}</span>
                {/* Being a member is the ordinary state, so it is not said. */}
                {account.role === "member" ? null : (
                  <Badge variant="secondary">
                    {t(`admin.accounts.role.${account.role}` as TranslationKey)}
                  </Badge>
                )}
                {account.onServer === false ? (
                  <Badge variant="destructive">
                    {t("admin.accounts.offServer")}
                  </Badge>
                ) : null}
              </p>
              <p className="text-muted-foreground text-sm">
                {t("admin.accounts.since", {
                  date: formatDate(account.createdAt, locale),
                })}
              </p>
            </div>

            <StaffNote
              accountId={account.id}
              note={account.staffNote}
              maxLength={STAFF_NOTE_MAX}
            />

            {isAdmin ? (
              <RowActions
                title={account.username}
                menu={
                  account.role === "admin"
                    ? []
                    : [
                        account.role === "member"
                          ? {
                              label: t("admin.accounts.promote"),
                              url: `/api/admin/accounts/${account.id}`,
                              body: { role: "assistant" },
                            }
                          : {
                              label: t("admin.accounts.demote"),
                              url: `/api/admin/accounts/${account.id}`,
                              body: { role: "member" },
                            },
                      ]
                }
              />
            ) : null}
          </li>
        ))}
      </ul>

      <Pagination
        page={page}
        pathname="/admin/accounts"
        params={params}
        label={t("pagination.accounts")}
      />
    </>
  );
}
