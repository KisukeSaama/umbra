import { z } from "zod";

import { idParam, jsonBody, route } from "@/lib/api";
import { requireStaff } from "@/lib/auth/session";
import { setSeriesEnabled, untrackSeries } from "@/lib/domain/series";
import { checkRate, perMinute } from "@/lib/rate-limit";

const schema = z.object({ enabled: z.boolean() });

export async function PATCH(request: Request, params: { id: string }) {
  return route(async () => {
    const account = await requireStaff();
    checkRate("admin", account.id, perMinute(60));
    const id = idParam(params);
    const { enabled } = await jsonBody(request, schema);
    return setSeriesEnabled(id, enabled);
  });
}

/** Stops tracking a series and drops its calendar and tasks. */
export async function DELETE(_request: Request, params: { id: string }) {
  return route(async () => {
    const account = await requireStaff();
    checkRate("admin", account.id, perMinute(60));
    const id = idParam(params);
    return untrackSeries(id);
  });
}
