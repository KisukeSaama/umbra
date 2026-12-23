import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** The name of a list, what it holds, and what else is said on its line. */
export function AdminHeading({
  id,
  title,
  count,
  aside,
  className,
}: {
  id?: string;
  title: ReactNode;
  count?: number;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1",
        className,
      )}
    >
      <h2 id={id} className="umbra-title-3 text-balance">
        {title}
        {count ? (
          <span className="text-muted-foreground ml-2.5 tabular-nums">
            {count}
          </span>
        ) : null}
      </h2>
      {aside ? (
        <div className="text-muted-foreground flex items-center gap-1 text-sm">
          {aside}
        </div>
      ) : null}
    </div>
  );
}
