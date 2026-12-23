"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { request, requestError } from "@/components/client-api";
import {
  ChevronRightIcon,
  FlagIcon,
  SearchIcon,
  SpinnerIcon,
} from "@/components/icons";
import { LoadingRegion } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { ReportReason } from "@/lib/db/schema";
import type { AlternateCut } from "@/lib/domain/cuts";
import type { LibraryMatch } from "@/lib/domain/library";
import type { TranslationKey } from "@/lib/i18n";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { reasonsFor, reasonsForCut, targetOf } from "@/lib/reports/reasons";

/**
 * Reporting a problem, as three choices.
 *
 * There is no text field anywhere in this component, and that is the design:
 * the member picks a title that is on the server, then where the problem is,
 * then what it is, out of a list that changes with where they pointed. The one
 * input on screen is a search box, and it only ever filters the local index.
 */

type Target = {
  kind: "movie" | "tv";
  providerId: string;
  title: string;
  /**
   * The re-cut the server holds it in, when it is one. A re-cut has no "where"
   * step and a shorter list of reasons: see `@/lib/reports/reasons`.
   */
  alternateCut?: AlternateCut | null;
};

export function ReportFlow({
  preset,
  variant = "ghost",
}: {
  preset?: Target;
  variant?: "ghost" | "outline" | "secondary";
}) {
  const t = useTranslator();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant={variant}
            size="lg"
            className="h-12 rounded-xl px-4 text-base"
          />
        }
      >
        <FlagIcon />
        {t("title.report")}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-muted-foreground pr-10 text-sm leading-snug font-medium tracking-normal">
            {t("report.title")}
          </DialogTitle>
          {/* Read aloud with the dialog; on screen the title is enough. */}
          <DialogDescription className="sr-only">
            {t("report.subtitle")}
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <ReportSteps preset={preset} onDone={() => setOpen(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ReportSteps({
  preset,
  onDone,
}: {
  preset?: Target;
  onDone: () => void;
}) {
  const t = useTranslator();
  const locale = useLocale();

  const [target, setTarget] = useState<Target | null>(preset ?? null);
  const [seasonNumber, setSeasonNumber] = useState<number | null>(null);
  const [episodeNumber, setEpisodeNumber] = useState<number | null>(null);
  // A series needs the "where" step answered before the reasons make sense.
  // A film has nowhere to point, and so has a re-cut: it numbers itself, the
  // page draws no ladder, and the report is about the series as a whole.
  const [placed, setPlaced] = useState(
    preset?.kind === "movie" || Boolean(preset?.alternateCut),
  );
  /** The reason on its way, so only the line that was pressed turns. */
  const [sending, setSending] = useState<ReportReason | null>(null);

  async function send(reason: ReportReason) {
    if (!target) return;
    setSending(reason);
    try {
      const body = await request<{ reportId: string; joined: boolean }>(
        "/api/reports",
        {
          method: "POST",
          body: {
            kind: target.kind,
            providerId: target.providerId,
            seasonNumber,
            episodeNumber,
            reason,
          },
        },
      );

      // The undo is offered here rather than on the dialog: the flow closes on
      // the last choice, so the moment right after it is the toast.
      toast.success(t(body.joined ? "report.joined" : "report.sent"), {
        action: {
          label: t("report.withdraw"),
          onClick: () => void withdraw(body.reportId),
        },
      });
      onDone();
    } catch (error) {
      toast.error(requestError(locale, error));
    } finally {
      setSending(null);
    }
  }

  /** Leaves the report just made, or just joined. */
  async function withdraw(reportId: string) {
    try {
      await request(`/api/reports/${reportId}`, { method: "DELETE" });
      toast.success(t("status.reportWithdrawn"));
    } catch (error) {
      toast.error(requestError(locale, error));
    }
  }

  if (!target)
    return (
      <TitleStep
        onPick={(match) => {
          setTarget(match);
          setPlaced(match.kind === "movie" || Boolean(match.alternateCut));
        }}
      />
    );

  if (!placed)
    return (
      <PlaceStep
        providerId={target.providerId}
        title={target.title}
        onPick={(season, episode) => {
          setSeasonNumber(season);
          setEpisodeNumber(episode);
          setPlaced(true);
        }}
      />
    );

  const reasons = target.alternateCut
    ? reasonsForCut()
    : reasonsFor(targetOf(target.kind, seasonNumber, episodeNumber));

  return (
    <div>
      <Question about={target.title}>{t("report.step.why")}</Question>
      {/* The list is short here, and a short list with no reason given reads
          as a list that is missing something. */}
      {target.alternateCut ? (
        <p className="text-muted-foreground mt-2 text-sm text-pretty">
          {t("report.cut.note")}
        </p>
      ) : null}
      <ul className="divide-border/70 -mx-3 mt-4 -mb-2 divide-y">
        {reasons.map((reason) => (
          <Choice
            key={reason}
            disabled={sending !== null}
            waiting={sending === reason}
            onPick={() => void send(reason)}
          >
            {t(`report.reason.${reason}` as TranslationKey)}
          </Choice>
        ))}
      </ul>
    </div>
  );
}

const PLACE = "h-11 rounded-xl px-4 text-base pointer-coarse:h-11";

/** What is being asked, and about which title once there is one. */
function Question({
  about,
  children,
}: {
  about?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="font-heading text-[1.75rem] leading-[1.05] text-balance sm:text-[2rem]">
        {children}
      </p>
      {about ? (
        <p className="text-muted-foreground mt-2 text-base">{about}</p>
      ) : null}
    </div>
  );
}

/** One answer of a list, a full line wide: a finger does not have to aim. */
function Choice({
  disabled = false,
  waiting = false,
  onPick,
  children,
}: {
  disabled?: boolean;
  waiting?: boolean;
  onPick: () => void;
  children: React.ReactNode;
}) {
  return (
    <li>
      <button
        type="button"
        disabled={disabled}
        onClick={onPick}
        className="group/choice hover:bg-secondary/70 focus-visible:ring-ring/50 flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-base sm:text-lg transition-colors outline-none focus-visible:ring-3 disabled:opacity-50"
      >
        <span className="min-w-0 flex-1">{children}</span>
        {waiting ? (
          <SpinnerIcon className="text-muted-foreground" />
        ) : (
          <ChevronRightIcon
            className="text-muted-foreground/70 group-hover/choice:text-foreground size-3.5 transition-colors"
            aria-hidden
          />
        )}
      </button>
    </li>
  );
}

/** Step one: which title, searched in the local index and nowhere else. */
function TitleStep({ onPick }: { onPick: (match: Target) => void }) {
  const t = useTranslator();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LibraryMatch[] | null>(null);
  const [loading, setLoading] = useState(false);

  const trimmed = query.trim();
  const tooShort = trimmed.length < 2;

  useEffect(() => {
    if (tooShort) return;

    let current = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const body = await request<{ results: LibraryMatch[] }>(
          `/api/library/search?q=${encodeURIComponent(trimmed)}`,
        );
        if (current) setResults(body.results);
      } catch (error) {
        // An empty list plus a word is the honest answer: without the catch
        // this was an unhandled rejection and a step that never came back.
        if (current) {
          setResults([]);
          toast.error(requestError(locale, error));
        }
      } finally {
        if (current) setLoading(false);
      }
    }, 300);

    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [trimmed, tooShort, locale]);

  return (
    <div className="space-y-3">
      <Question>{t("report.step.what")}</Question>
      <div className="border-border/70 focus-within:border-primary/50 flex items-center gap-3 rounded-xl border px-4 transition-colors">
        <SearchIcon className="text-muted-foreground" />
        <Input
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("report.searchPlaceholder")}
          aria-label={t("report.searchPlaceholder")}
          className="h-13 border-0 bg-transparent px-0 text-base pointer-coarse:h-13 shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
        {loading ? <SpinnerIcon className="text-muted-foreground" /> : null}
      </div>

      {tooShort || results === null ? (
        <p className="text-muted-foreground text-sm">
          {t("report.searchHint")}
        </p>
      ) : results.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("report.noMatch")}</p>
      ) : (
        <ul className="divide-border/70 -mx-3 max-h-72 divide-y overflow-y-auto">
          {results.map((match) => (
            <Choice
              key={match.ratingKey}
              onPick={() =>
                onPick({
                  kind: match.kind,
                  providerId: match.providerId,
                  title: match.title,
                  alternateCut: match.alternateCut,
                })
              }
            >
              {match.title}
              {match.year ? (
                <span className="text-muted-foreground ml-2 text-xs">
                  {match.year}
                </span>
              ) : null}
            </Choice>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Step two: where in the series, from what the server actually holds.
 *
 * The seasons are asked for on the way in, so the step opens on a list it does
 * not have yet: it says so with the shape of what is coming rather than
 * offering "the whole series" as if that were the only answer, and a refusal
 * says so too instead of leaving that half-truth on screen for good.
 */
function PlaceStep({
  providerId,
  title,
  onPick,
}: {
  providerId: string;
  title: string;
  onPick: (season: number | null, episode: number | null) => void;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const [seasons, setSeasons] = useState<number[] | null>(null);
  const [season, setSeason] = useState<number | null>(null);
  const [episodes, setEpisodes] = useState<
    { episodeNumber: number; title: string }[] | null
  >(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const body = await request<{ seasons: number[] }>(
          `/api/library/search?providerId=${encodeURIComponent(providerId)}`,
        );
        if (current) setSeasons(body.seasons);
      } catch (error) {
        if (current) {
          setFailed(true);
          toast.error(requestError(locale, error));
        }
      }
    })();
    return () => {
      current = false;
    };
  }, [providerId, locale]);

  /** A move between the two lists starts the next one from nothing. */
  function chooseSeason(next: number | null) {
    setEpisodes(null);
    setFailed(false);
    setSeason(next);
  }

  useEffect(() => {
    if (season === null) return;
    let current = true;
    void (async () => {
      try {
        const body = await request<{
          episodes: { episodeNumber: number; title: string }[];
        }>(
          `/api/library/search?providerId=${encodeURIComponent(providerId)}&season=${season}`,
        );
        if (current) setEpisodes(body.episodes);
      } catch (error) {
        if (current) {
          setFailed(true);
          toast.error(requestError(locale, error));
        }
      }
    })();
    return () => {
      current = false;
    };
  }, [providerId, season, locale]);

  if (season === null)
    return (
      <div className="space-y-5">
        <Question about={title}>{t("report.step.where")}</Question>
        <div className="flex flex-wrap gap-2">
          {/* The series as a whole is an answer whatever happens to the
              seasons, so it is drawn for real from the first paint. */}
          <Button className={PLACE} onClick={() => onPick(null, null)}>
            {t("report.wholeSeries")}
          </Button>
          {seasons === null && !failed ? (
            <PlaceSkeleton label={t("common.loading")} />
          ) : (
            (seasons ?? []).map((number) => (
              <Button
                key={number}
                variant="outline"
                className={PLACE}
                onClick={() => chooseSeason(number)}
              >
                {t("report.season", { number })}
              </Button>
            ))
          )}
        </div>
        {failed ? (
          <p className="text-muted-foreground text-sm">
            {t("report.placeFailed")}
          </p>
        ) : null}
      </div>
    );

  return (
    <div className="space-y-5">
      <Question about={title}>
        {t("report.season", { number: season })}
      </Question>
      <div className="flex flex-wrap gap-2">
        <Button className={PLACE} onClick={() => onPick(season, null)}>
          {t("report.wholeSeason")}
        </Button>
        {episodes === null && !failed ? (
          <PlaceSkeleton label={t("common.loading")} />
        ) : (
          (episodes ?? []).map((episode) => (
            <Button
              key={episode.episodeNumber}
              variant="outline"
              className={PLACE}
              onClick={() => onPick(season, episode.episodeNumber)}
            >
              {t("report.episode", { number: episode.episodeNumber })}
            </Button>
          ))
        )}
      </div>
      {failed ? (
        <p className="text-muted-foreground text-sm">
          {t("season.unavailable")}
        </p>
      ) : null}
      <Button
        variant="ghost"
        className={PLACE}
        onClick={() => chooseSeason(null)}
      >
        {t("common.back")}
      </Button>
    </div>
  );
}

/**
 * The choices before they are known: a handful of pills the size of the ones
 * about to land, so the row does not jump when they do.
 */
function PlaceSkeleton({ label }: { label: string }) {
  return (
    <LoadingRegion label={label} className="flex flex-wrap gap-2">
      {[0, 1, 2, 3].map((index) => (
        <Skeleton key={index} className="h-11 w-24 rounded-xl" />
      ))}
    </LoadingRegion>
  );
}
