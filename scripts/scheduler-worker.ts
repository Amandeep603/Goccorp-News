/**
 * Persistent background scheduler worker for AWS EC2 + PM2.
 *
 * Polls the secured internal publishing endpoint on a fixed interval so:
 *  - Due articles publish within <= SCHEDULER_INTERVAL_MS (default 30s)
 *  - Overdue articles recover automatically on startup/restart
 *  - Next.js ISR cache revalidation executes inside the live web server process
 *
 * Usage (PM2):
 *   pm2 start npm --name "govcorp-scheduler" -- run scheduler
 */

for (const envFile of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(envFile);
  } catch {
    // Environment variables may already be provided by PM2 / systemd / shell
  }
}

function getSafeDbName(): string {
  const raw = (process.env.DATABASE_URL || "").trim();
  if (!raw) return "unset";
  try {
    return new URL(raw).pathname.replace(/^\//, "") || "unknown";
  } catch {
    return "configured";
  }
}

const DEFAULT_INTERVAL_MS = 30_000;
const MIN_INTERVAL_MS = 10_000;

function getPollIntervalMs(): number {
  const raw = Number(process.env.SCHEDULER_INTERVAL_MS || DEFAULT_INTERVAL_MS);
  if (!Number.isFinite(raw) || raw < MIN_INTERVAL_MS) {
    return DEFAULT_INTERVAL_MS;
  }
  return Math.floor(raw);
}

function getEndpointUrl(): string {
  const explicit = (process.env.INTERNAL_APP_URL || "").trim().replace(/\/$/, "");
  const port = (process.env.PORT || "3000").trim();
  const baseUrl = explicit || `http://127.0.0.1:${port}`;
  return `${baseUrl}/api/internal/publish-scheduled`;
}

async function runTick(endpointUrl: string, secret: string): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const res = await fetch(endpointUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error(
        `[SCHEDULER_WORKER] HTTP ${res.status}:`,
        data?.error || "Scheduler tick failed"
      );
      return;
    }

    if (typeof data.publishedCount === "number" && data.publishedCount > 0) {
      console.log(
        `[SCHEDULER_WORKER] Published ${data.publishedCount} scheduled article(s) at ${new Date().toISOString()}`
      );
    }
    if (typeof data.failedCount === "number" && data.failedCount > 0) {
      console.warn(
        `[SCHEDULER_WORKER] ${data.failedCount} scheduled article(s) recorded publish errors.`
      );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network/fetch failure";
    console.error(`[SCHEDULER_WORKER] Tick error: ${msg}`);
  } finally {
    clearTimeout(timeout);
  }
}

function main() {
  const secret = (process.env.SCHEDULER_SECRET || process.env.CRON_SECRET || "").trim();
  if (!secret) {
    console.error(
      "[SCHEDULER_WORKER] FATAL: SCHEDULER_SECRET (or CRON_SECRET) is not set."
    );
    process.exit(1);
  }

  const intervalMs = getPollIntervalMs();
  const endpointUrl = getEndpointUrl();
  let running = false;
  let stopped = false;

  console.log(
    `[SCHEDULER_WORKER] Started (interval=${intervalMs}ms, target=${endpointUrl}, db=${getSafeDbName()})`
  );

  const execute = async () => {
    if (running || stopped) return;
    running = true;
    try {
      await runTick(endpointUrl, secret);
    } finally {
      running = false;
    }
  };

  // Allow Next.js a few seconds to bind on cold PM2 boot, then recover any overdue articles immediately
  const startupTimer = setTimeout(() => {
    void execute();
  }, 3_000);

  const intervalHandle = setInterval(() => {
    void execute();
  }, intervalMs);

  const shutdown = (signal: string) => {
    if (stopped) return;
    stopped = true;
    clearTimeout(startupTimer);
    clearInterval(intervalHandle);
    console.log(`[SCHEDULER_WORKER] Received ${signal}, shutting down cleanly.`);
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main();
