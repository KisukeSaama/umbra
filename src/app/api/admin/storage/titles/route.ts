import type { NextRequest } from "next/server";
import { z } from "zod";

import { route } from "@/lib/api";
import { requireStaff } from "@/lib/auth/session";
import { storageTitles } from "@/lib/domain/storage-reclaim";
import { TITLE_KINDS, TITLE_ORDERS } from "@/lib/domain/storage-titles";
import { checkRate, perMinute } from "@/lib/rate-limit";

/**
 * The heaviest titles, in another order or further down.
 *
 * The page carries the first screenful; this answers the rest without the
 * page, and the whole measured tree with it, being sent again.
 */

const schema = z.object({
  order: z.enum(TITLE_ORDERS),
  kind: z.enum(TITLE_KINDS),
  limit: z.coerce.number().int().min(1).max(600),
});

export async function GET(request: NextRequest) {
  return route(async () => {
    const account = await requireStaff();
    checkRate("admin-read", account.id, perMinute(120));
    return storageTitles(
      schema.parse(Object.fromEntries(request.nextUrl.searchParams)),
    );
  });
}
