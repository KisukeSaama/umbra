/**
 * Scheduled synchronisation for Umbra.
 *
 * The application has no scheduler of its own, and a cron on the host would put
 * application logic outside the application. This container calls the
 * sync endpoint on a loop.
 *
 * It holds no state: the endpoint is idempotent and catches up on its own, so a
 * worker that was down for a week is worth exactly one late call.
 */
const target = process.env.UMBRA_INTERNAL_URL ?? "http://web:3000";
const secret = process.env.CRON_SECRET;

/**
 * A duration read from the environment, or the default.
 *
 * `Number("")` is zero and `Number("half an hour")` is `NaN`, and a timer given
 * either fires at once: an empty or mistyped variable would turn this loop into
 * a flood against the sync endpoint. So anything that is not a positive number
 * is refused and the default stands.
 */
function positiveNumber(raw, fallback) {
  const value = Number(raw);
  if (raw === undefined || raw === null || raw === "") return fallback;
  if (!Number.isFinite(value) || value <= 0) {
    console.warn(`[worker] ignoring invalid duration "${raw}"`);
    return fallback;
  }
  return value;
}

const intervalMinutes = positiveNumber(process.env.SYNC_INTERVAL_MINUTES, 30);
const startupDelayMs =
  positiveNumber(process.env.SYNC_STARTUP_DELAY_SECONDS, 45) * 1000;

if (!secret) {
  console.error("[worker] CRON_SECRET is not set");
  process.exit(1);
}

/*
 * The first process of a container gets no default for a signal: unheard, Docker
 * waits ten seconds before killing it, and a deployment has the site down
 * meanwhile. Nothing is lost here, the next worker catches up.
 */
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => process.exit(0));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runOnce() {
  const startedAt = Date.now();
  try {
    const response = await fetch(`${target}/api/cron/sync`, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(15 * 60 * 1000),
    });
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error(`[worker] sync refused status=${response.status}`, body);
      return;
    }
    console.log(
      `[worker] sync done in ${Math.round((Date.now() - startedAt) / 1000)}s`,
      JSON.stringify(body.outcomes ?? []),
    );
  } catch (error) {
    console.error("[worker] sync failed", error);
  }
}

// The web container needs a moment to migrate and answer.
await sleep(startupDelayMs);

for (;;) {
  await runOnce();
  await sleep(intervalMinutes * 60 * 1000);
}
