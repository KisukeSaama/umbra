"use client";

import type { ComponentProps, ReactNode } from "react";

import { useMove, type Move } from "@/components/admin/use-move";
import { SpinnerIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

/**
 * One admin write behind one button, wherever it does not belong to a row of
 * moves. What it does and how it asks is `useMove`.
 */
export function ActionButton({
  url,
  method,
  body,
  children,
  successMessage,
  confirmMessage,
  ...buttonProps
}: {
  url: string;
  method?: Move["method"];
  body?: unknown;
  children: ReactNode;
  successMessage?: string;
  confirmMessage?: string;
} & Omit<ComponentProps<typeof Button>, "onClick" | "children">) {
  const { anchor, busy, start, dialog } = useMove();

  return (
    <div ref={anchor} className="contents">
      <Button
        {...buttonProps}
        disabled={busy || buttonProps.disabled}
        onClick={() =>
          start({
            label: children,
            url,
            method,
            body,
            confirm: confirmMessage,
            done: successMessage,
          })
        }
      >
        {busy ? <SpinnerIcon /> : null}
        {children}
      </Button>
      {dialog}
    </div>
  );
}
