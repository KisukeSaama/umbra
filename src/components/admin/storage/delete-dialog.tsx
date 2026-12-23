"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { request, requestError } from "@/components/client-api";
import { SpinnerIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  StorageDeletion,
  StorageWeight,
} from "@/lib/domain/storage-files";
import { formatBytes } from "@/lib/format";
import { useLocale, useTranslator } from "@/lib/i18n/client";

/** One thing about to go, wherever it stands. */
export type Doomed = {
  volume: string;
  path: string[];
  name: string;
  /** What it is called on screen, when that is not the name on the disk. */
  label?: string;
  /** What is lost with it: who asked for it. */
  note?: string;
};

type Folder = { volume: string; path: string[]; names: string[] };

/** The routes take one folder at a time, so a selection is cut into folders. */
function byFolder(items: readonly Doomed[]): Folder[] {
  const folders = new Map<string, Folder>();
  for (const { volume, path, name } of items) {
    const key = JSON.stringify([volume, path]);
    const folder = folders.get(key) ?? { volume, path, names: [] };
    folder.names.push(name);
    folders.set(key, folder);
  }
  return [...folders.values()];
}

/**
 * The question before the deletion, the same from the ranking and from the
 * list of files.
 *
 * Mounted for as long as it is open, so its state is born with it and dies
 * with it. Opening it asks the server what the selection weighs; the
 * destructive button waits for the answer, so the figure is always read
 * before it is acted on.
 */
export function DeleteDialog({
  items,
  heading,
  folders,
  onClose,
  onDeleted,
}: {
  /** Must keep its identity while the dialog is open: a new list is weighed again. */
  items: readonly Doomed[];
  heading: string;
  /** Something in the selection is a folder. */
  folders: boolean;
  onClose: () => void;
  /** What went, once every folder has answered. */
  onDeleted: (gone: Doomed[]) => void;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const [weight, setWeight] = useState<StorageWeight | null>(null);
  const [busy, setBusy] = useState(false);
  const groups = useMemo(() => byFolder(items), [items]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const total: StorageWeight = { bytes: 0, files: 0, partial: false };
        // One after the other: each is a walk of the same disk.
        for (const folder of groups) {
          const one = await request<StorageWeight>(
            "/api/admin/storage/files/weigh",
            { body: folder },
          );
          if (cancelled) return;
          total.bytes += one.bytes;
          total.files += one.files;
          total.partial ||= one.partial;
        }
        setWeight(total);
      } catch (error) {
        if (cancelled) return;
        toast.error(requestError(locale, error));
        onClose();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [groups, locale, onClose]);

  async function remove() {
    setBusy(true);
    const gone: Doomed[] = [];
    let failed = 0;
    for (const folder of groups) {
      try {
        const result = await request<StorageDeletion>(
          "/api/admin/storage/files",
          { method: "DELETE", body: folder },
        );
        failed += result.failed.length;
        for (const name of result.deleted)
          gone.push({ volume: folder.volume, path: folder.path, name });
      } catch (error) {
        // One folder refusing says nothing about the next.
        failed += folder.names.length;
        toast.error(requestError(locale, error));
      }
    }
    setBusy(false);
    if (gone.length > 0)
      toast.success(t("admin.storage.deleted", { count: gone.length }));
    if (failed > 0)
      toast.error(t("admin.storage.deleteFailed", { count: failed }));
    onDeleted(gone);
  }

  return (
    <Dialog open onOpenChange={(next) => (next || busy ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{heading}</DialogTitle>
          <DialogDescription>
            {t("admin.storage.deleteWarning")}
            {folders ? ` ${t("admin.storage.deleteFolders")}` : ""}
          </DialogDescription>
        </DialogHeader>

        <p className="flex items-center gap-2 text-sm font-medium tabular-nums">
          {weight ? (
            weight.partial ? (
              t("admin.storage.weightPartial", {
                bytes: formatBytes(weight.bytes, locale),
              })
            ) : (
              t("admin.storage.weight", {
                bytes: formatBytes(weight.bytes, locale),
                count: weight.files,
              })
            )
          ) : (
            <>
              <SpinnerIcon className="text-primary" />
              <span className="text-muted-foreground font-normal">
                {t("admin.storage.weighing")}
              </span>
            </>
          )}
        </p>

        <ul className="border-border/60 divide-border/60 max-h-60 divide-y overflow-y-auto rounded-lg border text-sm">
          {items.map((item) => (
            <li
              key={JSON.stringify([item.volume, item.path, item.name])}
              className="px-3 py-2"
              title={item.name}
            >
              <span className="block truncate">{item.label ?? item.name}</span>
              {item.note ? (
                <span className="text-muted-foreground block truncate text-xs">
                  {item.note}
                </span>
              ) : null}
            </li>
          ))}
        </ul>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="destructive"
            disabled={busy || weight === null}
            onClick={() => void remove()}
          >
            {busy ? <SpinnerIcon /> : <TrashIcon />}
            {heading}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
