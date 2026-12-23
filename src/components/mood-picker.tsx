"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";

import { formatPosterScore } from "@/components/formatting";
import {
  AdventureIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ComedyIcon,
  DiceIcon,
  DramaIcon,
  HorrorIcon,
  MovieIcon,
  LongIcon,
  PlayIcon,
  RomanceIcon,
  ShortIcon,
  SpaceIcon,
  TelevisionIcon,
  ThrillerIcon,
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
/** Long enough to press two filters, short enough to feel like an answer. */
const SETTLE_MS = 350;
/** The time the dark takes to come down over the orange, and back. */
const FALL_MS = 750;

type Step = "format" | "length" | "mood";
type Last = { at: number; answers: Answers; selection: Selection };

const FORMAT_ICONS = {
  movie: MovieIcon,
  series: TelevisionIcon,
  either: null,
} as const;

const COMMITMENT_ICONS = {
  short: ShortIcon,
  long: LongIcon,
  any: null,
} as const;

const MOOD_ICONS = {
  laugh: ComedyIcon,
  thrill: ThrillerIcon,
  horror: HorrorIcon,
  adventure: AdventureIcon,
  love: RomanceIcon,
  brain: SpaceIcon,
  drama: DramaIcon,
  any: null,
} as const;

/**
 * "I do not know what to watch", one plain question at a time.
 *
 * Three questions at most, each alone on an orange screen with answers the size
 * of cards: a film or a series, how long, which genre. A press is the answer,
 * except for the genres, where several can be meant. Whoever does not even want
 * to choose has one key for that from the start.
 *
 * Then the lights go down. The dark falls over the orange on the slant and one
 * title stands in it, with its picture and its story, because a wall of posters
 * hands the question back. The two keys keep their place whatever the length of
 * a title or of its story, so asking for another idea is one finger that never
 * has to move. The others follow in two runs: what can be watched tonight, and
 * what can be asked for.
 *
 * The last selection is kept for the tab, so opening a title and coming back
 * finds it where it was. Not one free-text field in the whole thing.
 */
export function MoodPicker() {
  // What the tab remembers is not known to the server. The first render agrees
  // with it, and the one that follows, before anything is painted, reads it.
  const hydrated = useHydrated();
  return (
    <Picker
      key={hydrated ? "client" : "server"}
      last={hydrated ? recallLast() : null}
    />
  );
}

/**
 * The picker while the page under it is still read: the same first question,
 * out of reach, since an answer given to a placeholder would be lost.
 */
export function PickerOpening() {
  const t = useTranslator();
  const hydrated = useHydrated();
  if (hydrated && recallLast())
    return (
      <div
        data-umbra-top="night"
        className="dark umbra-night umbra-cut-foot dark:[--background:var(--card)]!"
      >
        <div className={cn(ROOM, "umbra-container")}>
          <div className="h-11" />
          <StageLeadSkeleton label={t("common.loading")} />
        </div>
        <StageRunsSkeleton />
        <div className="h-[calc(var(--umbra-slant)+3rem)]" />
      </div>
    );
  return (
    <div
      inert
      data-umbra-top="sun"
      className="umbra-sun umbra-cut-foot relative isolate"
    >
      <div className="umbra-beam absolute inset-0 -z-10" aria-hidden />
      <Questions
        step="format"
        answers={OPEN}
        onAnswer={() => {}}
        onBack={() => {}}
        onGo={() => {}}
      />
    </div>
  );
}

function Picker({ last }: { last: Last | null }) {
  const t = useTranslator();
  const locale = useLocale();

  const [answers, setAnswers] = useState<Answers>(
    last ? { ...OPEN, ...last.answers } : OPEN,
  );
  const [step, setStep] = useState<Step>("format");
  const [view, setView] = useState<"questions" | "film">(
    last ? "film" : "questions",
  );
  /** One area coming down over the other. */
  const [falling, setFalling] = useState(false);
  /** Only a question that was moved to slides in; the first is just there. */
  const [started, setStarted] = useState(false);
  const [refining, setRefining] = useState(false);
  const [selection, setSelection] = useState<Selection | null>(
    last?.selection ?? null,
  );
  const [loading, setLoading] = useState(false);
  const skipped = useRef(new Set<string>());
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const landing = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Only the last question asked may answer, however slow the ones before it.
  const asked = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const refineKey = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);

  useEffect(() => {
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
    return () => {
      clearTimeout(settle.current);
      clearTimeout(landing.current);
    };
  }, []);

  // The key that was pressed is gone with its screen, so the focus is handed to
  // what replaced it: the next question, or the title that answers them.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step, view]);

  const roll = useCallback(
    async (next: Answers) => {
      const turn = ++asked.current;
      setLoading(true);
      try {
        const params = paramsOf(next);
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

  function turnTo(next: "questions" | "film") {
    moved.current = true;
    setStarted(true);
    setView(next);
    setRefining(false);
    setFalling(true);
    clearTimeout(landing.current);
    landing.current = setTimeout(() => setFalling(false), FALL_MS + 50);
  }

  /** The questions are answered: the lights go down on what they lead to. */
  function show(next: Answers) {
    setAnswers(next);
    setSelection(null);
    void roll(next);
    turnTo("film");
  }

  /** Every answer is taken back, the ones behind "more filters" included. */
  function restart() {
    clearTimeout(settle.current);
    asked.current++;
    setLoading(false);
    setAnswers(OPEN);
    setStep("format");
    remember(LAST_STORAGE_KEY, null);
    turnTo("questions");
  }

  function answer(patch: Partial<Answers>) {
    const next = { ...answers, ...patch };
    setAnswers(next);
    // Several genres can be meant, so the last question has a key of its own.
    if (step === "mood") return;
    moved.current = true;
    setStarted(true);
    // How long is only a question once it is known of what.
    setStep(step === "format" && next.format !== "either" ? "length" : "mood");
  }

  function back() {
    moved.current = true;
    setStarted(true);
    setStep(
      step === "mood" && answers.format !== "either" ? "length" : "format",
    );
  }

  function refine(patch: Partial<Answers>) {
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
  const chosen = spoken(answers, t);

  const questions = (
    <div
      key="questions"
      {...layer(view === "questions", falling, "sun", "umbra-sun isolate")}
    >
      <div className="umbra-beam absolute inset-0 -z-10" aria-hidden />
      <Questions
        step={step}
        entering={started}
        answers={answers}
        headingRef={view === "questions" ? heading : undefined}
        onAnswer={answer}
        onBack={back}
        onGo={show}
      />
    </div>
  );

  const film = (
    <div
      key="film"
      {...layer(
        view === "film",
        falling,
        "night",
        "dark umbra-night dark:[--background:var(--card)]!",
      )}
    >
      <div className="relative">
        <Backdrops
          name={lead ? `${lead.kind}:${lead.providerId}` : ""}
          backdropUrl={selection?.lead?.backdropUrl ?? null}
          posterUrl={lead?.posterUrl ?? null}
          dimmed={loading}
        />

        <div className={cn(ROOM, "umbra-container relative")}>
          <h1
            ref={view === "film" ? heading : undefined}
            tabIndex={-1}
            className="sr-only"
          >
            {t("picker.title")}
          </h1>
          <div
            className="relative flex flex-wrap items-center gap-2"
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !refining) return;
              setRefining(false);
              refineKey.current?.focus();
            }}
          >
            <Button
              variant="ghost"
              className={cn(OVER_PICTURE, "pl-3")}
              onClick={restart}
            >
              <ChevronLeftIcon className="size-3" />
              {t("picker.change")}
            </Button>
            {chosen ? (
              <p className="text-foreground/85 order-last basis-full truncate text-sm sm:order-none sm:min-w-0 sm:flex-1 sm:basis-auto sm:px-2 sm:text-base">
                {chosen}
              </p>
            ) : null}
            <Button
              ref={refineKey}
              variant="ghost"
              className={cn(OVER_PICTURE, "ml-auto")}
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

            {/* It opens over the picture, and on a wide screen it leaves the
                words alone: an answer is seen changing the title as given. */}
            {refining ? (
              <div
                id="picker-refine"
                className="umbra-fade bg-popover ring-foreground/10 absolute inset-x-0 top-13 z-20 space-y-6 rounded-2xl p-5 shadow-lg ring-1 sm:left-auto sm:w-[26rem] sm:p-6"
              >
                <Refinement label={t("picker.visualStyle")}>
                  {options("visualStyle", VISUAL_STYLES).map(
                    ({ value, label }) => (
                      <Chip
                        key={value}
                        on={answers.style === value}
                        onClick={() =>
                          refine({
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
                    onPick={(era) => refine({ era })}
                  />
                </Refinement>
                {answers.style === "anime" ? null : (
                  <Refinement label={t("picker.origin")}>
                    <Toggles
                      options={options("origin", ORIGINS)}
                      current={answers.origin}
                      onPick={(origin) => refine({ origin })}
                    />
                  </Refinement>
                )}
              </div>
            ) : null}
          </div>

          {lead && selection ? (
            <LeadTitle
              item={lead}
              lead={selection.lead}
              here={leadIsHere}
              loading={loading}
              onAnother={another}
            />
          ) : loading ? (
            <StageLeadSkeleton label={t("common.loading")} />
          ) : (
            <NoIdea
              failed={selection === null}
              onRetry={() => void roll(answers)}
              onChange={restart}
            />
          )}
        </div>
      </div>

      {selection ? (
        tonight.length + ideas.length > 0 ? (
          <div
            aria-busy={loading}
            className={cn(
              "umbra-container relative mt-6 grid gap-x-12 gap-y-12 transition-opacity duration-300 sm:mt-10",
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
      <div className="h-[calc(var(--umbra-slant)+3rem)]" />
    </div>
  );

  return (
    <section
      aria-label={t("picker.title")}
      className="relative overflow-hidden"
    >
      {view === "film" || falling ? film : null}
      {view === "questions" || falling ? questions : null}
    </section>
  );
}

/**
 * One of the two areas: the one being looked at, or the one it is coming down
 * over, which stays under it for the time of the fall and is out of reach.
 *
 * The edge of the fall is the foot the area ends on, so it travels at a
 * constant lean and simply stops. Only the one on top speaks for the header.
 */
function layer(
  current: boolean,
  falling: boolean,
  top: "sun" | "night",
  colour: string,
) {
  if (!current)
    return { inert: true, className: cn(colour, "absolute inset-x-0 top-0") };
  return {
    "data-umbra-top": top,
    className: cn(
      colour,
      "relative z-10 [clip-path:polygon(0_0,100%_0,100%_calc(100%_-_var(--umbra-slant)),0_100%)]",
      falling &&
        "transition-[clip-path] duration-750 ease-in-out starting:[clip-path:polygon(0_0,100%_0,100%_calc(0%_-_var(--umbra-slant)),0_0)]",
    ),
  };
}

/** Both areas fill the same first screen, so neither moves what is under it. */
const ROOM =
  "flex min-h-[max(38rem,calc(100svh-5rem-var(--umbra-tabbar)))] flex-col pt-5 sm:pt-7 lg:min-h-[clamp(38rem,calc(100svh-6rem),60rem)]";

/** One question, its answers as cards, and the way back or on under them. */
function Questions({
  step,
  entering = false,
  answers,
  headingRef,
  onAnswer,
  onBack,
  onGo,
}: {
  step: Step;
  /** Slides in, having been moved to. */
  entering?: boolean;
  answers: Answers;
  headingRef?: React.Ref<HTMLHeadingElement>;
  onAnswer: (patch: Partial<Answers>) => void;
  onBack: () => void;
  /** On to the film, with these answers. */
  onGo: (answers: Answers) => void;
}) {
  const t = useTranslator();
  const label = (axis: string, value: string) =>
    t(`picker.${axis}.${value}` as TranslationKey);

  const cards =
    step === "format"
      ? (["movie", "series", "either"] as const).map((format) => ({
          key: format,
          label: label("format", format),
          icon: FORMAT_ICONS[format],
          patch: {
            format,
            duration: "any",
            commitment: "any",
          } as Partial<Answers>,
        }))
      : step === "length"
        ? answers.format === "movie"
          ? DURATIONS.map((duration) => ({
              key: duration,
              label: label("duration", duration),
              icon: duration === "short" ? ShortIcon : null,
              patch: { duration } as Partial<Answers>,
            }))
          : COMMITMENTS.map((commitment) => ({
              key: commitment,
              label: label("commitment", commitment),
              icon: COMMITMENT_ICONS[commitment],
              patch: { commitment } as Partial<Answers>,
            }))
        : MOODS.map((mood) => ({
            key: mood,
            label: label("mood", mood),
            icon: MOOD_ICONS[mood],
            patch: {
              moods:
                mood === "any"
                  ? []
                  : answers.moods.includes(mood)
                    ? answers.moods.filter((other) => other !== mood)
                    : [...answers.moods, mood],
            } as Partial<Answers>,
          }));

  return (
    <div
      className={cn(
        ROOM,
        "umbra-container pb-[calc(var(--umbra-slant)+1.5rem)] sm:pt-10",
      )}
    >
      <div
        key={step}
        className={cn(
          "flex flex-1 flex-col",
          entering && "animate-in fade-in slide-in-from-right-6 duration-400",
        )}
      >
        <p className="truncate text-base font-medium sm:text-lg">
          {(step === "format" ? "" : spoken(answers, t, step)) ||
            t("picker.title")}
        </p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-1.5 text-[2.75rem] leading-[0.98] text-balance outline-none sm:text-[4.5rem] xl:text-[6rem]"
        >
          {t(
            step === "format"
              ? "picker.ask.format"
              : step === "mood"
                ? "picker.mood"
                : answers.format === "movie"
                  ? "picker.ask.duration"
                  : "picker.ask.commitment",
          )}
        </h1>
        {step === "mood" ? (
          <p className="mt-2 text-base sm:mt-3 sm:text-lg">
            {t("picker.several")}
          </p>
        ) : null}

        <div
          className={cn(
            "mt-6 grid flex-1 auto-rows-fr gap-3 sm:mt-8 sm:gap-4",
            step === "mood"
              ? "grid-cols-2 lg:grid-cols-4"
              : cards.length === 2
                ? "sm:grid-cols-2"
                : "sm:grid-cols-3",
          )}
        >
          {cards.map(({ key, label, icon, patch }) => (
            <Answer
              key={key}
              label={label}
              icon={icon}
              open={key === "any" || key === "either"}
              small={step === "mood"}
              on={
                step === "mood" && key !== "any"
                  ? answers.moods.includes(key as Mood)
                  : undefined
              }
              onClick={() =>
                step === "mood" && key === "any"
                  ? onGo({ ...answers, ...patch })
                  : onAnswer(patch)
              }
            />
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3 sm:mt-6">
        {step === "format" ? (
          <Button
            variant="ghost"
            size="lg"
            className={STEP_KEY}
            onClick={() => onGo(OPEN)}
          >
            <DiceIcon className="size-5" />
            {t("picker.surprise")}
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="lg"
            className={STEP_KEY}
            onClick={onBack}
          >
            <ChevronLeftIcon className="size-3.5" />
            {t("common.back")}
          </Button>
        )}
        {step === "mood" ? (
          <Button
            size="lg"
            className={cn(STEP_KEY, "flex-1 sm:flex-none sm:px-10")}
            onClick={() => onGo(answers)}
          >
            {t("picker.go")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

const STEP_KEY = "h-13 rounded-xl px-5 text-base";

/**
 * One answer, as a card of paper lying on the orange. The one that leaves it
 * open is the orange itself, a shade lighter, so the real choices come first.
 * Chosen, it turns to ink: only the genres stay on screen long enough to.
 */
function Answer({
  label,
  icon: Icon,
  open,
  small,
  on,
  onClick,
}: {
  label: string;
  icon: ((props: { className?: string }) => React.ReactNode) | null;
  open: boolean;
  small: boolean;
  /** Undefined for an answer that leads straight to the next question. */
  on?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "group/answer focus-visible:ring-foreground relative flex min-w-0 overflow-hidden rounded-2xl p-4 text-left transition-[translate,background-color,color] duration-200 outline-none focus-visible:ring-4 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.985] sm:p-6 pointer-fine:hover:-translate-y-1",
        small
          ? "min-h-19 items-center gap-3 sm:items-end lg:min-h-36"
          : "min-h-26 items-end sm:min-h-64",
        on
          ? "bg-foreground text-background"
          : open
            ? "bg-secondary"
            : "bg-card text-card-foreground",
      )}
    >
      {Icon ? (
        <Icon
          className={cn(
            "transition-transform duration-300 ease-out-quint pointer-fine:group-hover/answer:scale-110",
            small
              ? "size-7 sm:absolute sm:top-6 sm:right-6 sm:size-12"
              : "absolute top-1/2 right-5 size-18 -translate-y-1/2 sm:top-6 sm:right-6 sm:size-28 sm:translate-y-0 lg:size-36",
          )}
          aria-hidden
        />
      ) : null}
      <span
        className={cn(
          "font-heading min-w-0",
          small
            ? "text-[1.25rem] sm:text-[2rem]"
            : "max-w-[8em] self-center text-[2rem] sm:self-auto sm:text-[2.75rem] lg:text-[3.5rem]",
          "leading-none",
        )}
      >
        {label}
      </span>
      {on ? (
        <CheckIcon
          className="absolute top-2.5 right-2.5 size-4 sm:static sm:mb-1 sm:ml-1 sm:size-5"
          aria-hidden
        />
      ) : null}
    </button>
  );
}

/** The answers given, in the words they were given in; nothing for an open one. */
function spoken(
  answers: Answers,
  t: (key: TranslationKey) => string,
  before?: Step,
): string {
  const words: TranslationKey[] = [];
  if (answers.format !== "either")
    words.push(`picker.format.${answers.format}` as TranslationKey);
  if (before !== "length") {
    if (answers.duration !== "any")
      words.push(`picker.duration.${answers.duration}` as TranslationKey);
    if (answers.commitment !== "any")
      words.push(`picker.commitment.${answers.commitment}` as TranslationKey);
  }
  if (!before)
    for (const mood of answers.moods)
      words.push(`picker.mood.${mood}` as TranslationKey);
  return words.map((key) => t(key)).join(" · ");
}

/** What a control wears over a picture: the night behind it, nearly solid. */
const OVER_PICTURE =
  "h-11 rounded-xl px-4 bg-background/75 hover:bg-secondary aria-expanded:bg-secondary active:bg-secondary";

/** The words of the lead stand at the foot of the room, over its two keys. */
const LEAD_ROOM = "flex flex-1 flex-col justify-end pt-40 lg:pt-16";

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
  onAnother,
}: {
  item: Pick;
  lead: Lead | null;
  here: boolean;
  loading: boolean;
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
  const askable = !here && item.providerId !== null;

  return (
    <article aria-busy={loading} className="flex flex-1 flex-col">
      <div className={LEAD_ROOM} aria-live="polite">
        <div
          key={page}
          className={cn(
            "animate-in fade-in slide-in-from-bottom-2 max-w-[48rem] transition-opacity duration-500",
            loading && "opacity-45",
          )}
        >
          <h2
            className={cn(
              "font-heading line-clamp-2 pb-[0.1em] text-balance",
              // The larger the words, the fewer of them fit on two lines.
              item.title.length > 26
                ? "text-[2.5rem] sm:text-[3.5rem] lg:text-[4.75rem]"
                : "text-[3.5rem] sm:text-[5rem] lg:text-[7rem]",
              "leading-[0.95]",
            )}
          >
            <Link
              href={page}
              className="focus-visible:ring-ring/50 rounded-md outline-none focus-visible:ring-3"
            >
              {bindPunctuation(item.title)}
            </Link>
          </h2>
          <p className="text-foreground/80 mt-2.5 flex items-center gap-x-2.5 text-base tabular-nums sm:mt-4 sm:text-lg">
            {score ? <Score value={score} className="text-foreground" /> : null}
            <span className="truncate">{facts.join(" · ")}</span>
          </p>
          {lead?.overview ? (
            <p className="mt-3 line-clamp-3 max-w-[36rem] text-base leading-relaxed text-pretty sm:mt-4 lg:text-lg">
              {lead.overview}
            </p>
          ) : null}
        </div>
      </div>

      {/* The first key is as wide whatever it says, so the second stays under
          the finger that has just pressed it. */}
      <div className="mt-5 grid min-h-[6.75rem] grid-cols-2 content-start gap-2 sm:mt-7 sm:flex sm:min-h-13 sm:flex-wrap sm:gap-3">
        {watch ? (
          <PlexLink
            web={watch.web}
            app={watch.app}
            className={cn(buttonVariants({ size: "lg" }), LEAD_KEY)}
          >
            <PlayIcon />
            {t("title.openPlex")}
          </PlexLink>
        ) : askable ? (
          <QuickRequest
            key={page}
            look="key"
            className={LEAD_KEY}
            asked={item.availability === "requested"}
            kind={item.kind}
            providerId={item.providerId as string}
            title={item.title}
          />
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
          variant="ink"
          aria-disabled={loading}
          onClick={() => {
            if (loading) return;
            setTurns((count) => count + 1);
            onAnother();
          }}
          className={cn(LEAD_KEY, "sm:w-auto sm:px-6")}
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
        {watch || askable ? (
          <Link
            href={page}
            className={cn(
              buttonVariants({ size: "lg", variant: "link" }),
              "text-foreground col-span-full h-11 justify-self-start px-0 text-base sm:h-13 sm:px-3",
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

const LEAD_KEY = "h-13 rounded-xl px-3 text-base sm:w-[14.5rem]";

/** Nothing to put forward: said in one sentence, with the way out of it. */
function NoIdea({
  failed,
  onRetry,
  onChange,
}: {
  failed: boolean;
  onRetry: () => void;
  onChange: () => void;
}) {
  const t = useTranslator();
  return (
    <div role="status" className="flex flex-1 flex-col">
      <div className={LEAD_ROOM}>
        <p className="font-heading max-w-[34rem] text-[2.75rem] leading-none text-balance lg:text-[4.75rem]">
          {t(failed ? "picker.failed" : "picker.none")}
        </p>
      </div>
      <div className="mt-5 min-h-[6.75rem] sm:mt-7 sm:min-h-13">
        <Button
          size="lg"
          className="h-13 rounded-xl px-6 text-base"
          onClick={failed ? onRetry : onChange}
        >
          {t(failed ? "common.retry" : "picker.change")}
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
      <h2 className="font-heading mb-5 text-[1.5rem] leading-none sm:text-[2rem]">
        {title}
      </h2>
      <Rail name={`picks-${name}`}>
        {items.map((item) => (
          <div
            key={`${item.kind}:${item.providerId}`}
            className="relative w-36 shrink-0 snap-start sm:w-44"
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
                  sizes="(min-width: 640px) 11rem, 9rem"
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

/** One of the finer answers, in ink when it is on: orange is for the title. */
function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant={on ? "ink" : "outline"}
      size="lg"
      aria-pressed={on}
      onClick={onClick}
      className="px-4 pointer-coarse:h-11"
    >
      {children}
    </Button>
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
      <legend className="mb-2.5 text-base font-medium">{label}</legend>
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

function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/** The last selection of this tab, while it is still worth coming back to. */
function recallLast(): Last | null {
  const last = recall(LAST_STORAGE_KEY) as Last | null;
  return last?.selection && Date.now() - last.at < LAST_TTL_MS ? last : null;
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
