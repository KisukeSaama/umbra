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
 * Where a title stands, said once, at the foot of its poster.
 *
 * A glyph and its words together, so it is read at a glance and needs no code
 * to be learnt. It used to be said twice, a mark in the corner and a line under
 * the title, which gave every rail a ragged third line. Absent stays silent:
 * the button on the title's page is its answer.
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
    <span className="absolute bottom-1.5 left-1.5 flex max-w-[calc(100%-0.75rem)] items-center gap-1 rounded-md bg-[oklch(0.16_0.008_262/0.92)] px-1.5 py-1 text-xs leading-none font-medium text-[oklch(0.95_0.008_85)]">
      <Icon
        className={
          availability === "available"
            ? "size-3 text-[oklch(0.735_0.13_57)]"
            : "size-3"
        }
        aria-hidden
      />
      <span className="truncate">{t(label)}</span>
    </span>
  );
}
