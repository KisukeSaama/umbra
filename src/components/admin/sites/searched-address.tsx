import type { searchUrlParts } from "@/lib/search-site-detect";
import { cn } from "@/lib/utils";

/**
 * An address with the searched words set apart from what never changes, which
 * is the whole of what there is to understand about a search site.
 */
export function SearchedAddress({
  parts,
  fallback,
  className,
}: {
  parts: ReturnType<typeof searchUrlParts>;
  /** Shown as it is when nothing can be searched with it. */
  fallback: string;
  className?: string;
}) {
  return (
    <p
      title={parts?.url ?? fallback}
      className={cn(
        "text-muted-foreground text-sm leading-relaxed wrap-anywhere",
        className,
      )}
    >
      {parts ? (
        <>
          {parts.before}
          {parts.terms ? (
            <mark className="bg-primary/14 night:bg-foreground/14 text-foreground rounded box-decoration-clone px-1.5 py-0.5 font-medium max-sm:inline-block">
              {parts.terms}
            </mark>
          ) : null}
          {parts.after}
        </>
      ) : (
        fallback
      )}
    </p>
  );
}
