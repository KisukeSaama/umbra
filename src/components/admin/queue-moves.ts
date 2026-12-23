import type { RowActionsProps, RowMove } from "@/components/admin/row-actions";
import type { ReportStatus, RequestStatus } from "@/lib/db/schema";
import type { ReportRow } from "@/lib/domain/reports";
import type { RequestRow } from "@/lib/domain/requests";
import { canCarryNote, canMoveRequest } from "@/lib/requests";
import type { TranslationKey, Translator } from "@/lib/i18n";
import { isAsk, isLive, nextStatuses } from "@/lib/reports/reasons";
import { searchLinksFor, type SearchSiteView } from "@/lib/search-sites";

/**
 * What can be done with a request and with a report, as data.
 *
 * The desk and the queues draw the same row three ways, and none of them may
 * offer a move another would not: the moves are worked out here, from the
 * domain's own rules, and drawn wherever they are needed.
 */

type Moves = Pick<RowActionsProps, "decide" | "close" | "links" | "menu">;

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
 * Accepting a series is also what starts its tracking, so these buttons are
 * the entry point of the whole episode pipeline. It takes one press, since it
 * is the common answer and can be taken back; a word goes with it from the
 * menu. Putting off and refusing open on the box, because there the member
 * wants to know why.
 */
export function requestMoves(
  request: RequestRow,
  searchSites: SearchSiteView[],
  t: Translator,
): Moves {
  const { media, status } = request;
  const url = `/api/admin/requests/${request.id}`;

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
          url,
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
          url,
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

  return {
    decide: accept ? { accept, hold, refuse } : undefined,
    links:
      accept || status === "accepted" ? searchLinksFor(searchSites, media) : [],
    menu: menu.filter((one) => one !== undefined),
  };
}

/**
 * The moves come from the state machine in `src/lib/reports/reasons.ts`, so
 * one that is not legal is never offered and is refused by the domain if it
 * arrives anyway from a stale tab.
 *
 * The way out to the search pages is aimed at the place the member pointed at:
 * the season and the episode where there are any, the title alone otherwise.
 */
export function reportMoves(
  report: ReportRow,
  searchSites: SearchSiteView[],
  t: Translator,
): Moves {
  const { media, status } = report;
  const url = `/api/admin/reports/${report.id}`;
  const moves = nextStatuses(status, report.reason, report);

  const word = {
    name: "adminNote",
    label: t("admin.reports.note"),
    placeholder: t("admin.reports.notePlaceholder"),
    defaultValue: report.adminNote,
  };
  // Taking a report up is one press, since it can be taken back. What closes
  // it opens on the box: the note is where the outcome is read.
  const move = (
    to: ReportStatus,
    label: TranslationKey,
    silent = false,
    short?: TranslationKey,
  ): RowMove | undefined =>
    moves.includes(to)
      ? {
          label: t(label),
          short: short ? t(short) : undefined,
          url,
          body: { status: to },
          done: `${media.title} · ${t(`report.status.${to}` as TranslationKey)}`,
          note: silent ? undefined : word,
        }
      : undefined;

  const accept = move("acknowledged", "admin.reports.acknowledge", true);
  const refuse = move("rejected", "admin.reports.reject");
  const duplicate = move("duplicate", "admin.reports.duplicate");
  // Not while it is open: there the word belongs to taking it up. Closed
  // reports keep it: their note is the outcome, and can be worded better.
  const note: RowMove = {
    label: t(
      report.adminNote ? "admin.reports.editNote" : "admin.reports.addNote",
    ),
    url,
    body: {},
    note: word,
  };
  const menu = accept
    ? [move("acknowledged", "admin.reports.acknowledgeNote")]
    : [
        move("in_progress", "admin.reports.start"),
        note,
        duplicate,
        refuse,
        move("open", "admin.reports.reopen", true),
      ];

  return {
    // Nothing is put off here, and what somebody already said is the third way
    // a report goes: it takes the place between yes and no.
    decide: accept ? { accept, hold: duplicate, refuse } : undefined,
    close: isAsk(report.reason)
      ? move(
          "resolved",
          "admin.reports.resolveAsk",
          false,
          "admin.reports.resolveAskShort",
        )
      : move(
          "resolved",
          "admin.reports.resolve",
          false,
          "admin.reports.resolveShort",
        ),
    links: isLive(status)
      ? searchLinksFor(searchSites, {
          kind: media.kind,
          title: media.title,
          year: media.year,
          season: report.seasonNumber,
          episode: report.episodeNumber,
        })
      : [],
    menu: menu.filter((one) => one !== undefined),
  };
}

/** Where the member pointed, in the same words they were given. */
export function place(
  { media, seasonNumber, episodeNumber }: ReportRow,
  t: Translator,
): string {
  if (media.kind === "movie") return titleFacts(media, t);
  if (episodeNumber !== null && seasonNumber !== null)
    return `${t("report.season", { number: seasonNumber })} · ${t("report.episode", { number: episodeNumber })}`;
  if (seasonNumber !== null)
    return t("report.season", { number: seasonNumber });
  return t("report.wholeSeries");
}

/** What kind of title it is, and its year. */
export function titleFacts(
  media: { kind: "movie" | "tv"; year: number | null },
  t: Translator,
): string {
  return [
    t(media.kind === "movie" ? "common.movie" : "common.series"),
    media.year,
  ]
    .filter(Boolean)
    .join(" · ");
}
