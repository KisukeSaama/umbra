"use client";

import { useState } from "react";

import { formatBytes } from "@/lib/format";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** One day, its date already written out so both renders print the same one. */
export type RoomPoint = { at: number; freeBytes: number; label: string };

/** A projection longer than twice the past would be mostly guess. */
const MAX_AHEAD_RATIO = 2;

/**
 * The room left, day by day, down to nothing.
 *
 * The floor of the drawing is a full disk, so how high the line stands is how
 * much is left and where it is heading needs no axis to be read. Dashes carry
 * the recent pace on to the floor when it gets there soon enough to matter;
 * further than that it would be a guess drawn as a fact.
 *
 * It is drawn in the ink of the area it stands on.
 *
 * The line is stretched by the browser and everything that must not stretch,
 * dots and words, is laid over it, so nothing is measured before it is drawn.
 */
export function RoomChart({
  points,
  full,
}: {
  points: RoomPoint[];
  /** The day the disk fills at the current pace, and how to say it. */
  full: { at: number; label: string } | null;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const [active, setActive] = useState<number | null>(null);
  if (points.length < 2) return null;

  const first = points[0];
  const last = points[points.length - 1];
  const past = last.at - first.at;
  const ahead =
    full && full.at - last.at <= past * MAX_AHEAD_RATIO ? full : null;
  const end = ahead?.at ?? last.at;
  const top = Math.max(...points.map((point) => point.freeBytes)) * 1.12 || 1;
  const x = (at: number) => ((at - first.at) / (end - first.at)) * 100;
  const y = (bytes: number) => (1 - bytes / top) * 100;

  const line = points
    .map(
      (point) => `${x(point.at).toFixed(2)},${y(point.freeBytes).toFixed(2)}`,
    )
    .join(" L");
  const nowX = x(last.at);
  const shown = active === null ? null : points[active];

  function pick(clientX: number, box: DOMRect) {
    const at = first.at + ((clientX - box.left) / box.width) * (end - first.at);
    let best = 0;
    points.forEach((point, index) => {
      if (Math.abs(point.at - at) < Math.abs(points[best].at - at))
        best = index;
    });
    setActive(best);
  }

  return (
    <figure className="min-w-0">
      <div
        tabIndex={0}
        role="img"
        aria-label={t("admin.storage.chart", {
          from: formatBytes(first.freeBytes, locale),
          since: first.label,
          to: formatBytes(last.freeBytes, locale),
        })}
        className="focus-visible:ring-ring/50 relative h-44 touch-pan-y rounded-sm outline-none focus-visible:ring-3 sm:h-60"
        onPointerMove={(event) =>
          pick(event.clientX, event.currentTarget.getBoundingClientRect())
        }
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(event) => {
          const step =
            event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
          if (step === 0) return;
          event.preventDefault();
          setActive((current) =>
            Math.min(
              points.length - 1,
              Math.max(0, (current ?? points.length - 1) + step),
            ),
          );
        }}
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          aria-hidden
        >
          <path
            d={`M${line} L${nowX},100 L0,100 Z`}
            fill="currentColor"
            opacity="0.14"
          />
          <path
            d={`M${line}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          {ahead ? (
            <path
              d={`M${nowX},${y(last.freeBytes)} L100,100`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="2 5"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
        </svg>
        <span className="bg-foreground/20 absolute inset-x-0 bottom-0 h-px" />

        <Dot x={nowX} y={y(last.freeBytes)} />
        {ahead ? <Dot x={100} y={100} hollow /> : null}

        {shown ? (
          <>
            <span
              className="bg-foreground/25 absolute inset-y-0 w-px"
              style={{ left: `${x(shown.at)}%` }}
            />
            <Dot x={x(shown.at)} y={y(shown.freeBytes)} />
          </>
        ) : null}

        <Value x={0} y={y(first.freeBytes)} hidden={shown !== null}>
          {formatBytes(first.freeBytes, locale)}
        </Value>
        <Value
          x={nowX}
          y={y(last.freeBytes)}
          align={ahead ? "center" : "end"}
          hidden={shown !== null}
        >
          {formatBytes(last.freeBytes, locale)}
        </Value>
        {shown ? (
          <Value
            x={x(shown.at)}
            y={y(shown.freeBytes)}
            align={
              x(shown.at) < 12 ? "start" : x(shown.at) > 88 ? "end" : "center"
            }
          >
            {formatBytes(shown.freeBytes, locale)}
            <span className="ml-1.5 font-normal">{shown.label}</span>
          </Value>
        ) : null}
      </div>

      <figcaption className="relative mt-2 h-6 text-sm">
        <span className="absolute left-0">{first.label}</span>
        <span
          className={cn(
            "absolute",
            ahead ? "-translate-x-1/2" : "-translate-x-full",
          )}
          style={{ left: `${nowX}%` }}
        >
          {t("admin.storage.today")}
        </span>
        {ahead ? (
          <span className="absolute right-0 font-semibold">{ahead.label}</span>
        ) : null}
      </figcaption>
    </figure>
  );
}

function Dot({ x, y, hollow }: { x: number; y: number; hollow?: boolean }) {
  return (
    <span
      className={cn(
        "ring-background absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2",
        hollow ? "bg-background border-2 border-current" : "bg-current",
      )}
      style={{ left: `${x}%`, top: `${y}%` }}
    />
  );
}

/** A figure standing on its point, in ink: the line carries the colour. */
function Value({
  x,
  y,
  align = "start",
  hidden,
  children,
}: {
  x: number;
  y: number;
  align?: "start" | "center" | "end";
  hidden?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "text-foreground pointer-events-none absolute -mt-2.5 -translate-y-full rounded-sm px-1 text-base font-semibold whitespace-nowrap tabular-nums",
        align === "center" && "-translate-x-1/2",
        align === "end" && "-translate-x-full",
        hidden && "opacity-0",
      )}
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      {children}
    </span>
  );
}
