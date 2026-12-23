"use client";

import { useId, useState, type ReactNode } from "react";

import { ChevronDownIcon } from "@/components/icons";
import { useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * A long note, opened where it stands.
 *
 * What is folded is not in the page at all rather than clipped under an edge:
 * a link inside it would otherwise still take the focus, out of sight.
 */
export function Unfold({ lead, rest }: { lead: ReactNode; rest: ReactNode }) {
  const t = useTranslator();
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <div>
      <div id={id} className="space-y-4">
        {lead}
        {open ? <div className="umbra-fade">{rest}</div> : null}
      </div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="focus-visible:ring-ring/50 mt-1 -ml-1 inline-flex min-h-9 items-center gap-1.5 rounded-md px-1 text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 pointer-coarse:min-h-11"
      >
        {t(open ? "news.less" : "news.more")}
        <ChevronDownIcon
          aria-hidden
          className={cn("size-3 transition-transform", open && "rotate-180")}
        />
      </button>
    </div>
  );
}
