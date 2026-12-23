import type { RequestStatus } from "@/lib/db/schema";

/**
 * The steps a member sees a wait take, in order, for a title and for an ask.
 *
 * Kept apart from the domain because the title page draws them in the browser,
 * and nothing in `domain` may be loaded there.
 */
export const REQUEST_STEPS = ["requested", "accepted", "available"] as const;
export const ASK_STEPS = ["open", "acknowledged", "resolved"] as const;

/**
 * Where a request may go from where it is.
 *
 * The lifecycle in `docs/product.md` moves forward, and this is what makes it a
 * rule rather than a drawing. With any status accepted from any status,
 * `available` back to `requested` would hand a title that is on the server
 * back to the queue and tell the member about a step they had already been
 * told about.
 *
 * Putting a request off is for a title worth having that there is no room
 * for yet. It is neither a refusal nor a yes: the request keeps its place as
 * the title's one live request, so nobody asks for it a second time, and the
 * members waiting on it are told it will come once there is room. It can be
 * put off before or after being taken up, and it comes back by being accepted,
 * the day there is room, or by being refused, the day it is given up. See
 * `docs/adr/0021-a-request-can-wait-for-room.md`.
 *
 * The one step back is reopening a refusal, for an administrator who changes
 * their mind. It lands on `requested`, so the decision is made again from the
 * queue rather than skipped. A rejected request leaves the title askable,
 * though, so a member may have asked again in the meantime: the partial unique
 * index that carries "one live request per title" then refuses the reopening,
 * and `updateRequestStatus` answers with a conflict rather than a server error.
 *
 * `available` is not a move anyone makes. It says the title is on the server,
 * which is the one status search reads as "stop offering this ask", so it is
 * only ever written by the sync, from what `library_item` holds
 * (`closeRequestsPresentInLibrary`). A request closed by hand on a title the
 * sync has never seen would empty the follow-up page and hand the title
 * straight back to search, where the next member asks for it again.
 *
 * `removed` is its mirror, and written by the same sync: the title reached the
 * server and was deleted from it since (`retireRequestsGoneFromLibrary`). It
 * leaves the title askable again, as a new request, like a refusal does.
 */
const TRANSITIONS = {
  requested: ["accepted", "postponed", "rejected"],
  accepted: ["postponed", "rejected"],
  postponed: ["accepted", "rejected"],
  available: [],
  rejected: ["requested"],
  removed: [],
} satisfies Record<RequestStatus, RequestStatus[]>;

export function nextRequestStatuses(
  from: RequestStatus,
): readonly RequestStatus[] {
  return TRANSITIONS[from];
}

export function canMoveRequest(
  from: RequestStatus,
  to: RequestStatus,
): boolean {
  return nextRequestStatuses(from).includes(to);
}

/**
 * The note lives as long as it is shown, and arriving is what erases it. A
 * request whose title has since left the server is history, not a desk.
 */
export function canCarryNote(status: RequestStatus): boolean {
  return status !== "available" && status !== "removed";
}
