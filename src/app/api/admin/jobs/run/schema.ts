import { z } from "zod";

import { JOB_NAMES } from "@/lib/jobs/names";

/** One step alone, or the whole cycle when none is named. */
export const runSchema = z.object({ job: z.enum(JOB_NAMES).optional() });
