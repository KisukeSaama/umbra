import { StarIcon } from "@/components/icons";

/** A score beside the year: a fact about the title, in ink, off its picture. */
export function Score({ value }: { value: string }) {
  return (
    <span className="text-foreground/80 ml-auto inline-flex shrink-0 items-center gap-0.5 font-medium">
      <StarIcon className="size-3" aria-hidden />
      {value}
    </span>
  );
}
