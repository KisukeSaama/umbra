import type { Metadata } from "next";

import {
  AccountLine,
  DirectoryHead,
} from "@/components/admin/accounts/directory";
import { AdminHeading } from "@/components/admin/heading";
import { PinnedBar } from "@/components/admin/pinned-bar";
import { SearchBox } from "@/components/admin/search-box";
import { EmptyNote } from "@/components/empty-note";
import { AccountsIcon } from "@/components/icons";
import { Pagination } from "@/components/pagination";
import {
  countAccounts,
  countDirectory,
  listAccounts,
  requestsInFlight,
  type AccountRow,
} from "@/lib/domain/accounts";
import { serverMemberCount } from "@/lib/domain/membership";
import { requireStaffPage } from "@/lib/auth/session";
import {
  isDefaultDirectorySort,
  parseDirectorySort,
} from "@/lib/directory-sort";
import { getI18n, getTranslator } from "@/lib/i18n/server";
import { isQuiet } from "@/lib/last-visit";
import { paginate, parsePage, toSearchParams } from "@/lib/pagination";
import { parseQueueSearch } from "@/lib/queue";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("meta.admin", { section: t("admin.nav.accounts") }) };
}

const PATHNAME = "/admin/accounts";

/** Members per page. One line each, so the page holds more than a queue does. */
const PER_PAGE = 40;

/**
 * The directory: who a Plex name is, and who is still around.
 *
 * A Plex identity, a role, and nothing else: no e-mail, no profile, no
 * activity trail, no status. Access is not decided here: it follows the share
 * on plex.tv, checked at sign-in and by the membership sweep
 * (`docs/adr/0014-only-members-of-the-server.md`). When somebody was last
 * around is their last sign-in, the one date Umbra has, and it is called that.
 *
 * What is decided here is help. A member can be named an assistant, which
 * opens the workspace to them, and unnamed again, by the administrator alone:
 * an assistant reads this page and changes no role on it, and the route behind
 * the menu asks for the administrator anyway. The administrator is not on that
 * list: there is one, decided by configuration.
 *
 * Both roles may keep a note on a row, a reminder of who a Plex name belongs
 * to. It grants nothing, so it is not the administrator's alone, and it is
 * read here and nowhere else. See `docs/adr/0020-staff-remember-who-is-who.md`.
 */
export default async function AdminAccountsPage({
  searchParams,
}: PageProps<"/admin/accounts">) {
  const actor = await requireStaffPage();
  const isAdmin = actor.role === "admin";
  const { t, locale } = await getI18n();

  const params = toSearchParams(await searchParams);
  const search = parseQueueSearch(params.get("q"));
  const sort = parseDirectorySort(params.get("sort"));
  // How many people have the server, against how many of them ever opened
  // Umbra. Counted by the membership sweep, so this page waits on no gateway.
  const [total, onServer, found] = await Promise.all([
    countAccounts(),
    serverMemberCount(),
    countDirectory("members", search),
  ]);
  const page = paginate(found, parsePage(params.get("page")), PER_PAGE);
  const [team, members] = await Promise.all([
    page.page === 1 ? listAccounts("team", search, undefined, sort) : [],
    listAccounts(
      "members",
      search,
      { limit: page.perPage, offset: page.offset },
      sort,
    ),
  ]);
  const inFlight = await requestsInFlight(
    [...team, ...members].map(({ id }) => id),
  );

  // Read last sign-in first, so the quiet ones are the end of the list. Read
  // by any other column they are wherever it puts them, and nothing is cut off.
  const now = new Date();
  const firstQuiet = isDefaultDirectorySort(sort)
    ? members.findIndex(({ lastSeenAt }) => isQuiet(lastSeenAt, now))
    : -1;
  const around = firstQuiet === -1 ? members : members.slice(0, firstQuiet);
  const quiet = firstQuiet === -1 ? [] : members.slice(firstQuiet);

  const head = <DirectoryHead t={t} sort={sort} params={params} />;
  const lines = (accounts: AccountRow[], calm = false) =>
    accounts.map((account) => (
      <AccountLine
        key={account.id}
        account={account}
        inFlight={inFlight.get(account.id)}
        isAdmin={isAdmin}
        quiet={calm}
        t={t}
        locale={locale}
      />
    ));

  return (
    <>
      <PinnedBar
        showing={params.toString()}
        className="flex flex-wrap items-center gap-x-4 gap-y-3 lg:py-2 xl:shadow-none!"
      >
        <SearchBox
          pathname={PATHNAME}
          query={params.toString()}
          search={search}
          placeholder={t("admin.accounts.search")}
          label={t("admin.accounts.search")}
          className="sm:max-w-96"
        />
        <Pagination
          page={page}
          pathname={PATHNAME}
          params={params}
          label={t("pagination.accounts")}
          compact
          still
          className="ml-auto"
        />
      </PinnedBar>

      <div className="space-y-12">
        {team.length + members.length === 0 ? (
          <EmptyNote icon={AccountsIcon}>
            {t(search ? "admin.accounts.nobody" : "common.empty")}
          </EmptyNote>
        ) : null}

        {team.length > 0 ? (
          <section>
            <AdminHeading title={t("admin.accounts.team")} />
            {head}
            <ul className="divide-border/70 border-border/70 divide-y border-y">
              {lines(team)}
            </ul>
          </section>
        ) : null}

        {members.length > 0 ? (
          <section>
            <AdminHeading
              title={t("admin.accounts.members")}
              count={found}
              aside={
                onServer !== null && !search
                  ? t("admin.accounts.reach", {
                      members: onServer,
                      accounts: total,
                    })
                  : null
              }
            />
            {head}
            {around.length > 0 ? (
              <ul className="divide-border/70 border-border/70 divide-y border-y">
                {lines(around)}
              </ul>
            ) : null}
            {quiet.length > 0 ? (
              <>
                <h3 className="text-muted-foreground mt-8 mb-2 text-sm">
                  {t("admin.accounts.quiet")}
                </h3>
                <ul className="divide-border/60 border-border/60 divide-y border-y">
                  {lines(quiet, true)}
                </ul>
              </>
            ) : null}
            <Pagination
              page={page}
              pathname={PATHNAME}
              params={params}
              label={t("pagination.accounts")}
              still
            />
          </section>
        ) : null}
      </div>
    </>
  );
}
