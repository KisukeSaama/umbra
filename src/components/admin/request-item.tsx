import { requestMoves, titleFacts } from "@/components/admin/queue-moves";
import { QueueSelectBox } from "@/components/admin/queue-selection";
import { QueueTableRow, TitleLink } from "@/components/admin/queue-table";
import { Badge } from "@/components/ui/badge";
import type { RequestStatus } from "@/lib/db/schema";
import type { RequestRow } from "@/lib/domain/requests";
import { canMoveRequest } from "@/lib/requests";
import { formatDate } from "@/lib/format";
import type { TranslationKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { BULK_MOVES, bulkRequestTarget } from "@/lib/queue";
import type { SearchSiteView } from "@/lib/search-sites";

/**
 * One request in the queue.
 *
 * A row is one title, however many members want it: a second ask joins the
 * first, and the row names who is waiting: the first of them and how many
 * others, the whole list one press away. Every move and every word on it
 * reaches all of them.
 *
 * Once accepted, a row offers the way out to the search pages the
 * administration fetches from, aimed at this title and its year, and nothing to
 * press when it is found: the sync closes it.
 */
export function RequestItem({
  request,
  waiting,
  size,
  showStatus,
  searchSites,
}: {
  request: RequestRow;
  /** Who is waiting on it, by name, the first being whoever asked first. */
  waiting: string[];
  /** What it would take on the disks; left out where nothing is to decide. */
  size?: string | null;
  /** Left out where the list shown holds a single status. */
  showStatus: boolean;
  /** Read once by the page: a row never queries for its own buttons. */
  searchSites: SearchSiteView[];
}) {
  const { t, locale } = useI18n();
  const { media, status } = request;
  const fresh = status === "requested";

  return (
    <QueueTableRow
      select={
        <QueueSelectBox
          kind="request"
          id={request.id}
          title={media.title}
          moves={bulkMoves(status)}
          cancels={status === "accepted"}
        />
      }
      media={media}
      main={
        <>
          <p className="line-clamp-2 text-base leading-snug font-medium">
            <TitleLink media={media} />
          </p>
          <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-sm">
            {titleFacts(media, t)}
            {/* Asked again replaces "new": the title was fetched for the same
                person once already, and deleted since. */}
            {request.reasked && fresh ? (
              <Badge>{t("admin.requests.reasked")}</Badge>
            ) : showStatus && !fresh ? (
              <Badge variant={statusVariant(status)}>
                {t(`admin.requests.status.${status}` as TranslationKey)}
              </Badge>
            ) : null}
          </p>
          {request.removedAt && fresh ? (
            <p className="text-sm">
              {t("admin.requests.removedBefore", {
                date: formatDate(request.removedAt, locale),
              })}
            </p>
          ) : null}
        </>
      }
      waiting={waiting}
      createdAt={request.createdAt}
      size={size}
      note={request.adminNote}
      actions={requestMoves(request, searchSites, t)}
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
