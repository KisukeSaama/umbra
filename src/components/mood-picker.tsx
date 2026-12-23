"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { formatPosterScore } from "@/components/formatting";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  DiceIcon,
  PlayIcon,
} from "@/components/icons";
import { PlexLink } from "@/components/open-plex";
import { NightPicture, Still } from "@/components/night-picture";
import { Poster } from "@/components/poster";
import { QuickRequest } from "@/components/quick-request";
import { Rail } from "@/components/rail";
import { Score } from "@/components/score";
import { StageLeadSkeleton, StageRunsSkeleton } from "@/components/skeletons";
import { StatePill } from "@/components/state-pill";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  COMMITMENTS,
  type Commitment,
  DURATIONS,
  type Duration,
  ERAS,
  type Era,
  type Format,
  type Mood,
  MOODS,
  ORIGINS,
  type Origin,
  VISUAL_STYLES,
  type VisualStyle,
} from "@/lib/discovery/moods";
import type { CatalogResult } from "@/lib/domain/catalog";
import type { Lead } from "@/lib/domain/discovery";
import { formatRuntime } from "@/lib/format";
import { translateError, type TranslationKey } from "@/lib/i18n";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { bindPunctuation } from "@/lib/typography";
import { cn } from "@/lib/utils";

type Pick = {
  ratingKey?: string;
  providerId: string | null;
  kind: "movie" | "tv";
  title: string;
  year: number | null;
  posterUrl: string | null;
  voteAverage?: number | null;
  voteCount?: number;
  availability?: CatalogResult["availability"];
};
type Selection = { lead: Lead | null; tonight: Pick[]; ideas: Pick[] };

type Answers = {
  moods: Mood[];
  format: Format;
  /** One at most: none is every style. */
  style: VisualStyle | null;
  duration: Duration;
  commitment: Commitment;
  era: Era;
  origin: Origin;
};

const OPEN: Answers = {
  moods: [],
  format: "either",
  style: null,
  duration: "any",
  commitment: "any",
  era: "any",
  origin: "any",
};

const SKIPPED_STORAGE_KEY = "umbra-picker-skipped";
const LAST_STORAGE_KEY = "umbra-picker-last";
/** How long a selection is worth coming back to. */
const LAST_TTL_MS = 30 * 60 * 1000;
/** Long enough to press two moods, short enough to feel like an answer. */
const SETTLE_MS = 350;

/**
 * "I do not know what to watch", answered before it is asked.
 *
 * The page opens on a suggestion rather than on a form: somebody without an
 * idea should not have to answer six questions to be given one. The moods stand
 * above it and change it as they are pressed, and the finer answers wait behind
 * one word. No question is compulsory and there is nothing to submit.
 *
 * One title leads, with its picture and its story, because a wall of posters
 * hands the question back. The others follow in two runs: what can be watched
 * tonight, and what can be asked for.
 *
 * All of it stands in one room with the lights down, the page's own heading
 * included: "in the mood for" is the start of a sentence the moods finish. The
 * two keys keep their place whatever the length of a title or of its story, so
 * asking for another idea is one finger that never has to move.
 *
 * The last selection is kept for the tab, so opening a title and coming back
 * finds it where it was. Not one free-text field in the whole thing.
 */
export function MoodPicker() {
  const t = useTranslator();
  const locale = useLocale();

  const [answers, setAnswers] = useState<Answers>(OPEN);
  const [refining, setRefining] = useState(false);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [loading, setLoading] = useState(true);
  const skipped = useRef(new Set<string>());
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Only the last question asked may answer, however slow the ones before it.
  const asked = useRef(0);

  const roll = useCallback(
    async (next: Answers, auto = false) => {
      const turn = ++asked.current;
      setLoading(true);
      try {
        const params = paramsOf(next);
        if (auto) params.set("auto", "1");
        for (const key of skipped.current) params.append("exclude", key);
        const response = await fetch(`/api/discover/picks?${params}`);
        const body = await response.json();
        if (!response.ok)
          throw new Error(translateError(locale, body.messageKey));
        if (turn !== asked.current) return;
        setSelection(body as Selection);
        remember(LAST_STORAGE_KEY, {
          at: Date.now(),
          answers: next,
          selection: body,
        });
      } catch (error) {
        if (turn !== asked.current) return;
        toast.error(
          error instanceof Error
            ? error.message
            : translateError(locale, undefined),
        );
      } finally {
        if (turn === asked.current) setLoading(false);
      }
    },
    [locale],
  );

  useEffect(() => {
    // After the first paint: what the tab remembers is not known to the server,
    // so it cannot be part of what the page was rendered with.
    const start = setTimeout(() => {
      const keys = recall(SKIPPED_STORAGE_KEY);
      if (Array.isArray(keys))
        skipped.current = new Set(
          keys
            .filter(
              (key): key is string =>
                typeof key === "string" && /^(movie|tv):\d+$/.test(key),
            )
            .slice(-240),
        );
      const last = recall(LAST_STORAGE_KEY) as {
        at: number;
        answers: Answers;
        selection: Selection;
      } | null;
      if (last?.selection && Date.now() - last.at < LAST_TTL_MS) {
        setAnswers({ ...OPEN, ...last.answers });
        setSelection(last.selection);
        setLoading(false);
      } else void roll(OPEN, true);
    }, 0);
    return () => {
      clearTimeout(start);
      clearTimeout(settle.current);
    };
  }, [roll]);

  function change(patch: Partial<Answers>) {
    const next = { ...answers, ...patch };
    setAnswers(next);
    setLoading(true);
    clearTimeout(settle.current);
    settle.current = setTimeout(() => void roll(next), SETTLE_MS);
  }

  function another() {
    clearTimeout(settle.current);
    for (const item of [
      ...(selection?.tonight ?? []),
      ...(selection?.ideas ?? []),
    ])
      if (item.providerId)
        skipped.current.add(`${item.kind}:${item.providerId}`);
    remember(SKIPPED_STORAGE_KEY, [...skipped.current].slice(-240));
    void roll(answers);
  }

  const options = <T extends string>(axis: string, values: readonly T[]) =>
    values.map((value) => ({
      value,
      label: t(`picker.${axis}.${value}` as TranslationKey),
    }));
  const refined = [
    answers.style !== null,
    answers.duration !== "any",
    answers.commitment !== "any",
    answers.era !== "any",
    answers.origin !== "any",
  ].filter(Boolean).length;

  const lead = selection?.tonight[0] ?? selection?.ideas[0];
  const leadIsHere = Boolean(selection?.tonight[0]);
  const tonight = selection?.tonight.slice(1) ?? [];
  const ideas = selection
    ? leadIsHere
      ? selection.ideas
      : selection.ideas.slice(1)
    : [];

  const untouched = refined === 0 && answers.moods.length === 0;

  return (
    <section
      aria-labelledby="picker-title"
      className="dark umbra-night relative overflow-hidden pb-12 sm:pb-16"
    >
      <div className="relative">
        <Backdrops
          name={lead ? `${lead.kind}:${lead.providerId}` : ""}
          backdropUrl={selection?.lead?.backdropUrl ?? null}
          posterUrl={lead?.posterUrl ?? null}
          dimmed={loading}
        />

        <div className="umbra-container relative pt-5 sm:pt-8">
          <div
            className="relative grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-2.5 sm:gap-y-4 lg:grid-cols-[1fr_auto_auto]"
            onKeyDown={(event) => {
              if (event.key === "Escape") setRefining(false);
            }}
          >
            <h1
              id="picker-title"
              className="text-[2rem] leading-[1.2] sm:text-[2.75rem]"
            >
              {t("picker.title")}
            </h1>
            {/* It keeps its place when there is nothing to clear: a word that
                came and went would push the moods about. */}
            <Button
              variant="ghost"
              className={cn(OVER_PICTURE, untouched && "invisible")}
              onClick={() => change(OPEN)}
            >
              {t("picker.reset")}
            </Button>

            <div
              role="group"
              aria-label={t("picker.mood")}
              className="umbra-rail order-1 col-span-full -mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
            >
              {options("mood", MOODS)
                // "Anything" is where the row starts from, so it stands first.
                .sort(
                  (a, b) =>
                    Number(b.value === "any") - Number(a.value === "any"),
                )
                .map(({ value, label }) => {
                  const on =
                    value === "any"
                      ? answers.moods.length === 0
                      : answers.moods.includes(value);
                  return (
                    <Chip
                      key={value}
                      on={on}
                      onClick={() =>
                        change({
                          moods:
                            value === "any"
                              ? []
                              : on
                                ? answers.moods.filter((mood) => mood !== value)
                                : [...answers.moods, value],
                        })
                      }
                    >
                      {label}
                    </Chip>
                  );
                })}
            </div>

            <div className="order-1 col-span-full flex items-center gap-2 lg:order-none lg:col-span-1">
              <Choice
                label={t("picker.format")}
                options={options("format", [
                  "either",
                  "movie",
                  "series",
                ] as const)}
                value={answers.format}
                onPick={(format) =>
                  change({ format, duration: "any", commitment: "any" })
                }
              />
              <Button
                variant="ghost"
                className={cn(OVER_PICTURE, "px-2.5")}
                aria-expanded={refining}
                aria-controls="picker-refine"
                onClick={() => setRefining((open) => !open)}
              >
                {t("picker.refine")}
                {refined > 0 ? (
                  <span className="tabular-nums">{refined}</span>
                ) : null}
                <ChevronDownIcon
                  className={cn(
                    "size-3 transition-transform",
                    refining && "rotate-180",
                  )}
                />
              </Button>
            </div>

            {/* On a wide screen it opens over the picture and leaves the words
                alone, so an answer is seen changing the title as it is given. */}
            {refining ? (
              <div
                id="picker-refine"
                className="umbra-fade order-1 col-span-full space-y-4 py-1 lg:bg-popover lg:ring-foreground/10 lg:absolute lg:top-14 lg:right-0 lg:z-20 lg:w-[25rem] lg:space-y-6 lg:rounded-2xl lg:p-6 lg:shadow-lg lg:ring-1"
              >
                <Refinement label={t("picker.visualStyle")}>
                  {options("visualStyle", VISUAL_STYLES).map(
                    ({ value, label }) => (
                      <Chip
                        key={value}
                        small
                        on={answers.style === value}
                        onClick={() =>
                          change({
                            style: answers.style === value ? null : value,
                            // An anime already says where it was made.
                            ...(value === "anime"
                              ? { origin: "any" as const }
                              : {}),
                          })
                        }
                      >
                        {label}
                      </Chip>
                    ),
                  )}
                </Refinement>
                <Refinement label={t("picker.era")}>
                  <Toggles
                    options={options("era", ERAS)}
                    current={answers.era}
                    onPick={(era) => change({ era })}
                  />
                </Refinement>
                {answers.style === "anime" ? null : (
                  <Refinement label={t("picker.origin")}>
                    <Toggles
                      options={options("origin", ORIGINS)}
                      current={answers.origin}
                      onPick={(origin) => change({ origin })}
                    />
                  </Refinement>
                )}
                {answers.format === "movie" ? (
                  <Refinement label={t("picker.duration")}>
                    <Toggles
                      options={options("duration", DURATIONS)}
                      current={answers.duration}
                      onPick={(duration) => change({ duration })}
                    />
                  </Refinement>
                ) : answers.format === "series" ? (
                  <Refinement label={t("picker.commitment")}>
                    <Toggles
                      options={options("commitment", COMMITMENTS)}
                      current={answers.commitment}
                      onPick={(commitment) => change({ commitment })}
                    />
                  </Refinement>
                ) : null}
              </div>
            ) : null}
          </div>

          {lead && selection ? (
            <LeadTitle
              item={lead}
              lead={selection.lead}
              here={leadIsHere}
              loading={loading}
              close={refining}
              onAnother={another}
            />
          ) : loading ? (
            <StageLeadSkeleton label={t("common.loading")} />
          ) : (
            <NoIdea
              failed={selection === null}
              untouched={untouched && answers.format === "either"}
              onRetry={() => void roll(answers)}
              onClear={() => change(OPEN)}
            />
          )}
        </div>
      </div>

      {selection ? (
        tonight.length + ideas.length > 0 ? (
          <div
            aria-busy={loading}
            className={cn(
              "umbra-container relative mt-8 grid gap-x-12 gap-y-10 transition-opacity duration-300 sm:mt-10",
              tonight.length > 0 && ideas.length > 0 && "lg:grid-cols-2",
              loading && "opacity-40",
            )}
          >
            <Picks name="tonight" title={t("picker.tonight")} items={tonight} />
            <Picks name="ideas" title={t("picker.ideas")} items={ideas} />
          </div>
        ) : null
      ) : loading ? (
        <StageRunsSkeleton />
      ) : null}
    </section>
  );
}

/** What a control wears over a picture: the night behind it, nearly solid. */
const OVER_PICTURE =
  "bg-background/70 hover:bg-secondary aria-expanded:bg-secondary active:bg-secondary pointer-coarse:h-11";

/**
 * The room for the words of the lead. A floor rather than a height: it holds
 * the longest title on two lines and the whole of the story, so what stands
 * under it does not move from one idea to the next, and a larger text setting
 * can still push it.
 */
const LEAD_ROOM =
  "flex min-h-[clamp(18rem,calc(100svh-24.5rem),30rem)] flex-col justify-end lg:min-h-[clamp(25rem,calc(100svh-25rem),36rem)]";

/**
 * The pictures behind the lead, one dissolving into the next.
 *
 * The one on screen stays until the next has loaded and come up over it, so a
 * new idea never opens on a dark room.
 */
function Backdrops({
  name,
  backdropUrl,
  posterUrl,
  dimmed,
}: {
  name: string;
  backdropUrl: string | null;
  posterUrl: string | null;
  dimmed: boolean;
}) {
  const current = { id: 0, name, backdropUrl, posterUrl };
  const [layers, setLayers] = useState([current]);
  const top = layers[layers.length - 1];
  if (top.name !== name) setLayers([...layers, { ...current, id: top.id + 1 }]);

  return (
    <NightPicture
      className={cn(
        "transition-opacity duration-500",
        dimmed && name !== "" && "opacity-45",
      )}
    >
      {layers.map((layer) => (
        <Layer
          key={layer.id}
          backdropUrl={layer.backdropUrl}
          posterUrl={layer.posterUrl}
          onShown={() =>
            setLayers((all) => all.filter((other) => other.id >= layer.id))
          }
        />
      ))}
    </NightPicture>
  );
}

function Layer({
  backdropUrl,
  posterUrl,
  onShown,
}: {
  backdropUrl: string | null;
  posterUrl: string | null;
  onShown: () => void;
}) {
  const [ready, setReady] = useState(!backdropUrl && !posterUrl);
  return (
    <div
      onAnimationEnd={onShown}
      className={cn(
        "bg-background absolute inset-0",
        ready ? "umbra-fade [animation-duration:900ms]" : "opacity-0",
      )}
    >
      <Still
        backdropUrl={backdropUrl}
        posterUrl={posterUrl}
        onSettled={() => setReady(true)}
      />
      {/* Without a picture of its own the film still has a face: the poster,
          sharp, where the picture would have been looked at. */}
      {!backdropUrl && posterUrl ? (
        <div className="absolute top-32 right-[12%] hidden w-[19rem] lg:block">
          <Poster src={posterUrl} alt="" captioned sizes="19rem" />
        </div>
      ) : null}
    </div>
  );
}

/** The pick that leads: what it is, the story, one thing to do, or the next. */
function LeadTitle({
  item,
  lead,
  here,
  loading,
  close,
  onAnother,
}: {
  item: Pick;
  lead: Lead | null;
  here: boolean;
  loading: boolean;
  /** Drawn up under the finer answers, so a phone shows both at once. */
  close: boolean;
  onAnother: () => void;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const [turns, setTurns] = useState(0);
  const score = formatPosterScore(item.voteAverage, item.voteCount, locale);
  const facts = [
    item.kind === "movie" ? t("common.movie") : t("common.series"),
    item.year,
    item.kind === "movie" && lead?.runtime ? formatRuntime(lead.runtime) : null,
    lead?.genres.join(", "),
  ].filter(Boolean);
  const page = `/title/${item.kind}/${item.providerId}`;
  const watch = here && lead?.plex ? lead.plex : null;

  return (
    <article aria-busy={loading}>
      <div
        className={cn(LEAD_ROOM, close && "max-lg:min-h-0 max-lg:pt-4")}
        aria-live="polite"
      >
        <div
          key={page}
          className={cn(
            "animate-in fade-in slide-in-from-bottom-2 max-w-[40rem] transition-opacity duration-500",
            loading && "opacity-45",
          )}
        >
          <h2
            className={cn(
              "font-heading line-clamp-2 pb-[0.1em] tracking-[-0.02em] text-balance",
              // The larger the words, the fewer of them fit on two lines.
              item.title.length > 26
                ? "text-[2.5rem] lg:text-[4.25rem]"
                : "text-[3.25rem] sm:text-[4rem] lg:text-[6.25rem]",
              "leading-[0.98]",
            )}
          >
            <Link
              href={page}
              className="focus-visible:ring-ring/50 rounded-md outline-none focus-visible:ring-3"
            >
              {bindPunctuation(item.title)}
            </Link>
          </h2>
          <p className="text-muted-foreground mt-2.5 flex items-center gap-x-2.5 text-sm tabular-nums sm:mt-4 sm:text-base">
            {score ? <Score value={score} className="text-foreground" /> : null}
            <span className="truncate">{facts.join(" · ")}</span>
          </p>
          {lead?.overview ? (
            <p className="mt-3 line-clamp-3 max-w-[34rem] text-base leading-relaxed text-pretty sm:mt-4 lg:line-clamp-4 lg:text-[1.0625rem]">
              {lead.overview}
            </p>
          ) : null}
        </div>
      </div>

      {/* The first key is as wide whatever it says, so the second stays under
          the finger that has just pressed it. */}
      <div className="mt-5 grid min-h-[6.25rem] grid-cols-2 content-start gap-2 sm:mt-7 sm:flex sm:min-h-12 sm:flex-wrap sm:gap-3">
        {watch ? (
          <PlexLink
            web={watch.web}
            app={watch.app}
            className={cn(buttonVariants({ size: "lg" }), LEAD_KEY)}
          >
            <PlayIcon />
            {t("title.openPlex")}
          </PlexLink>
        ) : (
          <Link
            href={page}
            className={cn(buttonVariants({ size: "lg" }), LEAD_KEY)}
          >
            {t("picker.details")}
          </Link>
        )}
        {/* Not disabled while it answers: a key that goes dead under the
            finger loses the focus with it. */}
        <Button
          size="lg"
          variant="ghost"
          aria-disabled={loading}
          onClick={() => {
            if (loading) return;
            setTurns((count) => count + 1);
            onAnother();
          }}
          className={cn(
            LEAD_KEY,
            "bg-foreground/14 hover:bg-foreground/20 active:bg-foreground/24 [&_svg]:text-foreground sm:w-auto sm:px-5",
          )}
        >
          <span
            aria-hidden
            className="transition-[rotate] duration-700 ease-out-quint"
            style={{ rotate: `${turns * 180}deg` }}
          >
            <DiceIcon className="size-5" />
          </span>
          {t("picker.again")}
        </Button>
        {watch ? (
          <Link
            href={page}
            className={cn(
              buttonVariants({ size: "lg", variant: "link" }),
              "text-foreground col-span-full h-11 justify-self-start px-0 sm:h-12 sm:px-3",
            )}
          >
            {t("picker.details")}
            <ChevronRightIcon className="size-3" />
          </Link>
        ) : null}
      </div>
    </article>
  );
}

const LEAD_KEY = "h-12 px-3 text-base sm:w-[13.5rem]";

/** Nothing to put forward: said in one sentence, with the way out of it. */
function NoIdea({
  failed,
  untouched,
  onRetry,
  onClear,
}: {
  failed: boolean;
  /** No answer was given, so there is none to take back. */
  untouched: boolean;
  onRetry: () => void;
  onClear: () => void;
}) {
  const t = useTranslator();
  const retry = failed || untouched;
  return (
    <div role="status">
      <div className={LEAD_ROOM}>
        <p className="font-heading max-w-[34rem] text-[2.5rem] leading-[1.05] tracking-[-0.02em] text-balance lg:text-[4rem]">
          {t(retry ? "picker.failed" : "picker.none")}
        </p>
      </div>
      <div className="mt-5 min-h-[6.25rem] sm:mt-7 sm:min-h-12">
        <Button
          size="lg"
          className="h-12 px-5 text-base"
          onClick={retry ? onRetry : onClear}
        >
          {t(retry ? "common.retry" : "picker.startOver")}
        </Button>
      </div>
    </div>
  );
}

function Picks({
  name,
  title,
  items,
}: {
  name: string;
  title: string;
  items: Pick[];
}) {
  const t = useTranslator();
  if (items.length === 0) return null;
  return (
    <section className="min-w-0">
      <h2 className="mb-4 text-lg font-semibold tracking-tight">{title}</h2>
      <Rail name={`picks-${name}`}>
        {items.map((item) => (
          <div
            key={`${item.kind}:${item.providerId}`}
            className="relative w-32 shrink-0 snap-start sm:w-36"
          >
            <Link
              href={`/title/${item.kind}/${item.providerId}`}
              className="group focus-visible:ring-ring/50 block rounded-lg outline-none focus-visible:ring-3"
            >
              <div className="relative transition-transform duration-200 group-active:scale-[0.97]">
                <Poster
                  src={item.posterUrl}
                  alt={item.title}
                  captioned
                  sizes="9rem"
                />
                {/* The heading already says these are here: only what is not
                    whole is worth a word on every picture. */}
                {item.availability === "available" ? null : (
                  <StatePill availability={item.availability} t={t} />
                )}
              </div>
              <p className="mt-2.5 truncate text-sm font-medium group-hover:underline">
                {item.title}
              </p>
              <PickMeta item={item} />
            </Link>
            {item.availability === "absent" && item.providerId ? (
              <QuickRequest
                kind={item.kind}
                providerId={item.providerId}
                title={item.title}
              />
            ) : null}
          </div>
        ))}
      </Rail>
    </section>
  );
}

/** The line under a pick: the one every card in Umbra carries. */
function PickMeta({ item }: { item: Pick }) {
  const t = useTranslator();
  const locale = useLocale();
  const score = formatPosterScore(item.voteAverage, item.voteCount, locale);
  return (
    <p className="text-muted-foreground flex items-center gap-1 text-xs tabular-nums">
      <span className="truncate">
        {item.kind === "movie" ? t("common.movie") : t("common.series")}
        {item.year ? ` · ${item.year}` : ""}
      </span>
      {score ? <Score value={score} className="ml-auto" /> : null}
    </p>
  );
}

/**
 * One answer. Ink when it is on rather than ochre: several can be on at once,
 * and the lamp belongs to the title they lead to. Off, it keeps the night behind
 * its word, since it stands on a picture.
 */
function Chip({
  on,
  small = false,
  onClick,
  children,
}: {
  on: boolean;
  small?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant={on ? "ink" : "outline"}
      size={small ? "sm" : "lg"}
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "rounded-full",
        small ? "px-3.5" : "px-4.5 pointer-coarse:h-11",
        !on && "bg-background/70 dark:bg-background/70",
      )}
    >
      {children}
    </Button>
  );
}

/** A closed choice in one track, the chosen one lifted out of it. */
function Choice<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onPick: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-background/70 inset-ring inset-ring-foreground/12 inline-flex rounded-lg p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onPick(option.value)}
          className={cn(
            "focus-visible:ring-ring/50 h-8 rounded-[10px] px-2.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 sm:px-3 pointer-coarse:h-10",
            option.value === value
              ? "bg-foreground/16 text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Refinement({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset>
      <legend className="text-muted-foreground mb-2.5 text-sm">{label}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

/**
 * The finer answers as things to switch on. "Any" is what nothing pressed
 * already means, so it is not drawn.
 */
function Toggles<T extends string>({
  options,
  current,
  onPick,
}: {
  options: { value: T; label: string }[];
  current: T;
  onPick: (value: T) => void;
}) {
  return options
    .filter(({ value }) => value !== "any")
    .map(({ value, label }) => (
      <Chip
        key={value}
        small
        on={current === value}
        onClick={() => onPick(current === value ? ("any" as T) : value)}
      >
        {label}
      </Chip>
    ));
}

/** Nothing answered is a surprise, drawn from what the member likes. */
function paramsOf(answers: Answers): URLSearchParams {
  const params = new URLSearchParams();
  const open =
    JSON.stringify({ ...answers, moods: [] }) === JSON.stringify(OPEN) &&
    answers.moods.length === 0;
  if (open) {
    params.set("mode", "surprise");
    return params;
  }
  for (const mood of answers.moods.length > 0
    ? answers.moods
    : (["any"] as const))
    params.append("mood", mood);
  for (const style of answers.style ? [answers.style] : VISUAL_STYLES)
    params.append("visualStyle", style);
  params.set("format", answers.format);
  params.set("duration", answers.duration);
  params.set("commitment", answers.commitment);
  params.set("era", answers.era);
  params.set("origin", answers.origin);
  return params;
}

/** The tab's own memory. It can be refused, and nothing depends on it. */
function recall(key: string): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function remember(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not remembering is harmless.
  }
}
