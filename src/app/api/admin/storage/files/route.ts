import type { NextRequest } from "next/server";
import { z } from "zod";

import { jsonBody, route } from "@/lib/api";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import {
  forgetStorageEntries,
  recordStorageSnapshot,
} from "@/lib/domain/storage";
import {
  deleteStorageEntries,
  listStorageDirectory,
  MAX_BATCH,
} from "@/lib/domain/storage-files";
import { checkRate, perMinute } from "@/lib/rate-limit";

/**
 * The explorer's two verbs.
 *
 * Reading one directory is open to the staff, the way the map is. Deleting is
 * the administrator's alone: it is the first thing in Umbra that changes the
 * machine rather than the database, and the assistants' scope is everything
 * except what cannot be taken back (see ADR 0009 and 0012).
 *
 * A path arrives as names, never as a string with separators in it, and the
 * domain checks every one of them against the volume it belongs to.
 */

const pathSchema = z.array(z.string().min(1).max(255)).max(32);

const selectionSchema = z.object({
  volume: z.string().min(1).max(200),
  path: pathSchema,
  names: z.array(z.string().min(1).max(255)).min(1).max(MAX_BATCH),
});

export async function GET(request: NextRequest) {
  return route(async () => {
    const account = await requireStaff();
    // A read, so the cap is there to stop a loop rather than to count glances.
    checkRate("admin-read", account.id, perMinute(120));
    const params = request.nextUrl.searchParams;
    const volume = params.get("volume") ?? "";
    const path = pathSchema.parse(params.getAll("path"));
    return listStorageDirectory(volume, path);
  });
}

export async function DELETE(request: NextRequest) {
  return route(async () => {
    const account = await requireAdmin();
    checkRate("storage-delete", account.id, perMinute(30));
    const { volume, path, names } = await jsonBody(request, selectionSchema);

    const result = await deleteStorageEntries(volume, path, names);

    // The gauge and the map should say what just happened without waiting for
    // the scheduled pass. Neither is a walk: one is a system call, the other
    // takes the names off the tree already measured. The files are gone
    // whatever happens to either, so neither may turn the answer into an error.
    if (result.deleted.length > 0) {
      await recordStorageSnapshot().catch((error) => {
        console.warn("[storage] snapshot after deletion failed", error);
      });
      await forgetStorageEntries(volume, path, result.deleted).catch(
        (error) => {
          console.warn("[storage] map after deletion failed", error);
        },
      );
    }

    return result;
  });
}
