import Link from "@/components/link";

import { PINNED_HEAD } from "@/components/admin/filters";
import { RowActions } from "@/components/admin/row-actions";
import { SortLink } from "@/components/admin/sort-link";
import { StaffNote } from "@/components/admin/staff-note";
import { Badge } from "@/components/ui/badge";
import {
  nextDirectorySort,
  type DirectoryColumn,
  type DirectorySort,
} from "@/lib/directory-sort";
import type { AccountRow, InFlight } from "@/lib/domain/accounts";
import { STAFF_NOTE_MAX } from "@/lib/staff-note";
import { formatDate, formatDateTime } from "@/lib/format";
import type { Locale, TranslationKey, Translator } from "@/lib/i18n";
import { lastVisit } from "@/lib/last-visit";
import { cn } from "@/lib/utils";

/** One set of columns for every group, so the eye goes down any of them. */
const COLUMNS =
  "xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_11rem_7.5rem_9rem_2.75rem]";

const HEADS = [
  ["name", "admin.accounts.name"],
  ["who", "admin.accounts.who"],
  ["seen", "admin.accounts.lastSeen"],
  ["requests", "admin.accounts.requests"],
  ["since", "admin.accounts.memberSince"],
] as const satisfies readonly [DirectoryColumn, TranslationKey][];

/**
 * The names of the columns, where there are any, kept over their group. Each
 * sorts the whole directory, not the page of it on screen.
 */
export function DirectoryHead({
  t,
  sort,
  params,
}: {
  t: Translator;
  sort: DirectorySort;
  params: URLSearchParams;
}) {
  const href = (column: DirectoryColumn) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    const value = nextDirectorySort(sort, column);
    if (value) next.set("sort", value);
    else next.delete("sort");
    const query = next.toString();
    return `/admin/accounts${query ? `?${query}` : ""}`;
  };
  return (
    <div
      className={cn(
        "text-muted-foreground border-border/70 hidden gap-x-5 border-b py-2.5 text-sm xl:grid",
        COLUMNS,
        PINNED_HEAD,
      )}
    >
      {HEADS.map(([column, key]) => (
        <span key={column} className="first:pl-12">
          <SortLink
            href={href(column)}
            direction={
              sort.column !== column
                ? null
                : sort.descending
                  ? "descending"
                  : "ascending"
            }
          >
            {t(key)}
          </SortLink>
        </span>
      ))}
    </div>
  );
}

/**
 * One person: the Plex name, who it is, when they last signed in, what they
 * are waiting for, since when they are here.
 *
 * On a phone they take two lines, the note under the name since it is the one
 * that says who this is, and the arrival date gives up its place.
 */
export function AccountLine({
  account,
  inFlight,
  isAdmin,
  quiet = false,
  t,
  locale,
}: {
  account: AccountRow;
  inFlight: InFlight | undefined;
  /** Whoever reads this may name an assistant; an assistant may not. */
  isAdmin: boolean;
  /** Not back for months: the row steps back, and stays readable. */
  quiet?: boolean;
  t: Translator;
  locale: Locale;
}) {
  const { username, role } = account;
  const seen = lastVisit(account.lastSeenAt, locale);

  return (
    <li
      className={cn(
        "relative grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 py-2.5 transition-opacity data-leaving:opacity-40 xl:min-h-16 xl:gap-x-5 xl:py-2",
        COLUMNS,
      )}
    >
      <div className="contents min-w-0 items-center gap-3 xl:flex">
        <span
          aria-hidden
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-full text-sm font-medium max-xl:row-span-2 max-xl:self-start",
            role === "member"
              ? "bg-foreground/7"
              : "bg-foreground text-background",
            quiet && "text-muted-foreground bg-foreground/5",
          )}
        >
          {username.trim().charAt(0).toLocaleUpperCase(locale)}
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 xl:block">
          <p
            className={cn(
              "text-base leading-snug font-medium break-words",
              quiet && "text-muted-foreground font-normal",
            )}
          >
            {username}
          </p>
          {role === "member" ? null : (
            <p className="text-muted-foreground text-xs">
              {t(`admin.accounts.role.${role}` as TranslationKey)}
            </p>
          )}
          {account.onServer === false ? (
            <Badge variant="destructive" className="xl:mt-1">
              {t("admin.accounts.offServer")}
            </Badge>
          ) : null}
          <time
            dateTime={account.lastSeenAt.toISOString()}
            className="text-muted-foreground ml-auto text-sm tabular-nums xl:hidden"
          >
            {seen}
          </time>
        </div>
      </div>

      <div className="text-muted-foreground col-start-2 row-start-2 flex min-w-0 flex-wrap items-center gap-x-4 text-sm xl:contents">
        <div className="min-w-0 has-[textarea]:basis-full xl:col-start-2 xl:row-start-1">
          <StaffNote
            accountId={account.id}
            username={username}
            note={account.staffNote}
            maxLength={STAFF_NOTE_MAX}
          />
        </div>
        <time
          dateTime={account.lastSeenAt.toISOString()}
          title={`${t("admin.accounts.lastSeen")}: ${formatDateTime(account.lastSeenAt, locale)}`}
          className={cn(
            "tabular-nums max-xl:hidden",
            !quiet && "text-foreground",
          )}
        >
          {seen}
        </time>
        {inFlight ? (
          <Link
            href={`/admin/requests?${new URLSearchParams({
              ...(inFlight.stage === "todo" ? {} : { stage: inFlight.stage }),
              q: username,
            })}`}
            className="text-foreground decoration-foreground/30 hover:decoration-foreground focus-visible:ring-ring w-fit rounded-sm underline underline-offset-4 tabular-nums transition-colors outline-none focus-visible:ring-3 pointer-coarse:py-2.5"
          >
            {t("admin.accounts.inFlight", { count: inFlight.count })}
          </Link>
        ) : (
          <span className="hidden xl:block" />
        )}
        <span
          className="tabular-nums max-sm:hidden"
          title={t("admin.accounts.memberSince")}
        >
          <span className="xl:hidden">
            {t("admin.accounts.memberSince").toLocaleLowerCase(locale)}{" "}
          </span>
          {formatDate(account.createdAt, locale)}
        </span>
      </div>

      <div className="col-start-3 row-start-1 max-xl:row-span-2 xl:col-start-6">
        {isAdmin && role !== "admin" ? (
          <RowActions
            title={username}
            menu={[
              {
                label: t(
                  role === "member"
                    ? "admin.accounts.promote"
                    : "admin.accounts.demote",
                ),
                url: `/api/admin/accounts/${account.id}`,
                body: { role: role === "member" ? "assistant" : "member" },
              },
            ]}
          />
        ) : null}
      </div>
    </li>
  );
}
