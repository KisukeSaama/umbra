import { CheckIcon, CircleHalfIcon, ClockIcon } from "@/components/icons";
import type { Availability } from "@/lib/domain/availability";
import type { TranslationKey } from "@/lib/i18n";

const STATES = {
  available: { label: "status.availableShort", icon: CheckIcon },
  partial: { label: "status.partialPill", icon: CircleHalfIcon },
  requested: { label: "status.requestedShort", icon: ClockIcon },
} as const satisfies Partial<
  Record<Availability, { label: TranslationKey; icon: unknown }>
>;

/**
 * Where a title stands, said once, at the head of its poster.
 *
 * A glyph and its words together, so it is read at a glance and needs no code
 * to be learnt. At the head and not at the foot, because the foot is where a
 * poster prints its own title. Absent stays silent: the button that asks for
 * it stands in the very same place.
 *
 * Night ink on night paper whatever the theme, because it sits on a picture and
 * not on the page. No hook in it, so the server cards and the picker share it.
 */
export function StatePill({
  availability,
  t,
}: {
  availability: Availability | undefined;
  t: (key: TranslationKey) => string;
}) {
  if (!availability || availability === "absent") return null;
  const { label, icon: Icon } = STATES[availability];
  return (
    <span className="absolute top-2 left-2 flex h-8 max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-lg bg-[oklch(0.185_0.005_40/0.92)] px-2.5 text-sm leading-none font-medium text-[oklch(0.955_0.01_80)]">
      <Icon
        className={
          availability === "available"
            ? "size-3.5 text-[oklch(0.735_0.155_57)]"
            : "size-3.5"
        }
        aria-hidden
      />
      <span className="truncate">{t(label)}</span>
    </span>
  );
}

/** The same answer on the page rather than on a picture, at the end of a row. */
export function StateMark({
  availability,
  t,
}: {
  availability: Availability | undefined;
  t: (key: TranslationKey) => string;
}) {
  if (!availability || availability === "absent") return null;
  const { label, icon: Icon } = STATES[availability];
  return (
    <span className="text-muted-foreground flex shrink-0 items-center gap-1.5 text-sm">
      <Icon
        className={
          availability === "available" ? "text-primary size-3.5" : "size-3.5"
        }
        aria-hidden
      />
      {t(label)}
    </span>
  );
}
