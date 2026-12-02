import { isDbConfigured } from "@/lib/db";
import { maybeRunRetention } from "./services/retention";

let lastCheck = 0;
const CHECK_EVERY_MS = 10 * 60_000;

/**
 * Call from the root layout: at most every 10 minutes per server process it checks (in the DB)
 * whether the daily retention run is due, and starts it in the background. Never blocks or throws.
 */
export function scheduleMaintenance(): void {
  if (!isDbConfigured() || process.env.NEXT_PHASE === "phase-production-build") return;
  const t = Date.now();
  if (t - lastCheck < CHECK_EVERY_MS) return;
  lastCheck = t;
  void maybeRunRetention();
}
