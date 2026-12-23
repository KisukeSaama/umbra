import { QueueRow } from "@/components/admin/queue-row";
import { QueueSelectBox } from "@/components/admin/queue-selection";
import type { RowMove } from "@/components/admin/row-actions";
import { since } from "@/components/admin/since";
import { WaitingList } from "@/components/admin/waiting-list";
import { Badge } from "@/components/ui/badge";
import type { RequestStatus } from "@/lib/db/schema";
import {
  canCarryNote,
  canMoveRequest,
  type RequestRow,
} from "@/lib/domain/requests";
import { formatDate } from "@/lib/format";
import type { TranslationKey } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { BULK_MOVES, bulkRequestTarget } from "@/lib/queue";
import { searchLinksFor, type SearchSiteView } from "@/lib/search-sites";

/**
 * One request row as the administration works it, on the desk and in the queue
 * alike.
 *
 * A row is one title, however many members want it: a second ask joins the
 * first, and the row names who is waiting: the first of them and how many
 * others, the whole list one press away. Every move and every word on it
 * reaches all of them.
 *
 * Accepting a series is also what starts its tracking, so the buttons here are
 * the entry point of the whole episode pipeline. It takes one press, since it
 * is the common answer and can be taken back; a word goes with it from the
 * menu. Putting off and refusing open on the box, because there the member
 * wants to know why.
 *
 * Once accepted, a row offers the way out to the search pages the
 * administration fetches from, aimed at this title and its year, and nothing to
 * press when it is found: the sync closes it.
 */
export async function RequestItem({
  request,
  waiting,
  detail,
  showStatus,
  searchSites,
  selectable = false,
}: {
  request: RequestRow;
  /** Who is waiting on it, by name, the first being whoever asked first. */
  waiting: string[];
  /** The episodes aired and missing, for a series already under watch. */
  detail?: string;
  /** Left out where the list shown holds a single status. */
  showStatus: boolean;
  /** Read once by the page: a row never queries for its own buttons. */
  searchSites: SearchSiteView[];
  /** Carries a box, inside a `QueueSelection`. */
  selectable?: boolean;
}) {
  const { t, locale } = await getI18n();
  const { media, status } = request;

  const move = (
    to: RequestStatus,
    label: TranslationKey,
    word?: { from: string | null },
    short?: TranslationKey,
  ): RowMove | undefined =>
    canMoveRequest(status, to)
      ? {
          label: t(label),
          short: short ? t(short) : undefined,
          url: `/api/admin/requests/${request.id}`,
          body: { status: to },
          done: `${media.title} · ${t(`admin.requests.status.${to}` as TranslationKey)}`,
          note: word
            ? {
                name: "adminNote",
                label: t("admin.requests.note"),
                placeholder: t(NOTE_PLACEHOLDERS[to]),
                defaultValue: word.from,
              }
            : undefined,
        }
      : undefined;

  // A word written while fetching the title says nothing true once the request
  // is declined, nor once it stops waiting for room: only taking up a new ask
  // opens on the word already there.
  const fresh = { from: null };
  const accept = move("accepted", "admin.requests.accept");
  const hold = move(
    "postponed",
    "admin.requests.postpone",
    fresh,
    "admin.requests.postponeShort",
  );
  const refuse = move(
    "rejected",
    status === "accepted" ? "admin.requests.cancel" : "admin.requests.reject",
    fresh,
  );
  const word: RowMove | undefined =
    status !== "requested" && canCarryNote(status)
      ? {
          label: t(
            request.adminNote
              ? "admin.requests.editNote"
              : "admin.requests.addNote",
          ),
          url: `/api/admin/requests/${request.id}`,
          body: {},
          note: {
            name: "adminNote",
            label: t("admin.requests.note"),
            placeholder: t("admin.requests.notePlaceholder"),
            defaultValue: request.adminNote,
          },
        }
      : undefined;

  // A new ask can be answered with a word too, from the menu.
  const acceptWord = move("accepted", "admin.requests.acceptNote", {
    from: status === "requested" ? request.adminNote : null,
  });
  const menu = accept
    ? [acceptWord, word]
    : [word, hold, refuse, move("requested", "admin.requests.reopen")];

  return (
    <QueueRow
      select={
        selectable ? (
          <QueueSelectBox
            kind="request"
            id={request.id}
            title={media.title}
            moves={bulkMoves(status)}
            cancels={status === "accepted"}
          />
        ) : undefined
      }
      media={media}
      facts={[
        t(media.kind === "movie" ? "common.movie" : "common.series"),
        media.year,
      ]
        .filter(Boolean)
        .join(" · ")}
      badge={
        /* Asked again replaces "new": the title was fetched for the same
           person once already, and deleted since. */
        request.reasked && status === "requested" ? (
          <Badge>{t("admin.requests.reasked")}</Badge>
        ) : showStatus && status !== "requested" ? (
          <Badge variant={statusVariant(status)}>
            {t(`admin.requests.status.${status}` as TranslationKey)}
          </Badge>
        ) : null
      }
      detail={
        request.removedAt && status === "requested"
          ? t("admin.requests.removedBefore", {
              date: formatDate(request.removedAt, locale),
            })
          : detail
      }
      meta={
        <>
          {waiting.length > 0 ? (
            <>
              <WaitingList names={waiting} title={media.title} />
              {" · "}
            </>
          ) : null}
          <time
            dateTime={request.createdAt.toISOString()}
            title={formatDate(request.createdAt, locale)}
          >
            {since(request.createdAt, locale)}
          </time>
        </>
      }
      note={request.adminNote}
      actions={{
        decide: accept ? { accept, hold, refuse } : undefined,
        links:
          accept || status === "accepted"
            ? searchLinksFor(searchSites, media)
            : [],
        menu: menu.filter((one) => one !== undefined),
      }}
    />
  );
}

/**
 * Quiet, whatever it says: a new request has its buttons to call for attention,
 * and neither a refusal nor a request put off is an error.
 */
function statusVariant(status: RequestStatus) {
  switch (status) {
    case "postponed":
    case "rejected":
      return "outline";
    default:
      return "secondary";
  }
}

/** What the box under a move invites, by where the move goes. */
const NOTE_PLACEHOLDERS = {
  requested: "admin.requests.notePlaceholder",
  accepted: "admin.requests.notePlaceholder",
  postponed: "admin.requests.postponeNotePlaceholder",
  available: "admin.requests.notePlaceholder",
  rejected: "admin.requests.declineNotePlaceholder",
  removed: "admin.requests.notePlaceholder",
} as const satisfies Record<RequestStatus, TranslationKey>;

/**
 * The moves a selection may make on this row: the ones the row itself offers,
 * so ticking it never reaches further than pressing on it would. Which move
 * follows which is the domain's rule, and no second copy of it is kept here.
 */
function bulkMoves(status: RequestStatus) {
  return BULK_MOVES.filter((move) =>
    canMoveRequest(status, bulkRequestTarget(move)),
  );
}
