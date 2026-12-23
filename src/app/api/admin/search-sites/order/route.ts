import { NextRequest } from "next/server";
import { z } from "zod";

import { jsonBody, route } from "@/lib/api";
import { requireStaff } from "@/lib/auth/session";
import { reorderSearchSites } from "@/lib/domain/search-sites";
import { checkRate, perMinute } from "@/lib/rate-limit";

const schema = z.object({ ids: z.array(z.uuid()).min(1).max(200) });

/** The order of the sites, sent whole: the first one is the button. */
export async function PUT(request: NextRequest) {
  return route(async () => {
    const account = await requireStaff();
    checkRate("admin", account.id, perMinute(60));
    const { ids } = await jsonBody(request, schema);
    return reorderSearchSites(ids);
  });
}
