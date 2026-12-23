import { cn } from "@/lib/utils";

/**
 * How far along a thing is, drawn. The words beside it say the same, so it is
 * hidden from a screen reader rather than read as a second status.
 */
export function StepBar({
  reached,
  total,
  className,
}: {
  /** Index of the step it is at, or -1 when it left the usual path. */
  reached: number;
  total: number;
  className?: string;
}) {
  return (
    <span className={cn("flex w-full gap-1", className)} aria-hidden>
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cn(
            "h-1.5 flex-1 rounded-full",
            index <= reached ? "bg-primary" : "bg-foreground/12",
          )}
        />
      ))}
    </span>
  );
}
