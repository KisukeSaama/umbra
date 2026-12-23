import { StarIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * A score beside the year: a fact about the title, in ink, off its picture.
 * Where it stands in its line is the line's business, so it brings no margin.
 */
export function Score({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-foreground/80 inline-flex shrink-0 items-center gap-0.5 font-medium",
        className,
      )}
    >
      <StarIcon className="size-3" aria-hidden />
      {value}
    </span>
  );
}
