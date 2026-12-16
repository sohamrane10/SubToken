import { GEMINI_INTAKE_CONFIG } from "@/lib/gemini/config";
import { getSupabaseAdmin } from "@/lib/supabase/server";

interface MemoryBucket {
  count: number;
  windowStartMs: number;
}

const memoryRateLimits = new Map<string, MemoryBucket>();
const memoryDailySpend = new Map<string, { spendUsd: number; requests: number }>();

export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function resetInMemoryGuardsForTests(): void {
  memoryRateLimits.clear();
  memoryDailySpend.clear();
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Atomic per-IP rate limiter backed by Supabase Postgres RPC (`atomic_check_rate_limit`).
 * Fails closed when Supabase is configured and errors; uses in-memory fallback only
 * in local/unit-test environments without Supabase credentials.
 */
export async function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number = 3600,
  nowMs: number = Date.now()
): Promise<RateLimitResult> {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    try {
      const { data, error } = await supabase.rpc("atomic_check_rate_limit", {
        p_bucket: bucketKey,
        p_max: maxRequests,
        p_window_seconds: windowSeconds,
      });

      const row = Array.isArray(data) ? data[0] : data;
      if (!error && row) {
        return {
          allowed: Boolean(row.allowed),
          remaining: Number(row.remaining ?? 0),
          retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
        };
      }
      // Fail closed when Supabase is configured so serverless instances cannot bypass limits
      return { allowed: false, remaining: 0, retryAfterSeconds: 60 };
    } catch {
      return { allowed: false, remaining: 0, retryAfterSeconds: 60 };
    }
  }

  // If deployed on Vercel without Supabase configured, fail closed for AI safety
  if (process.env.VERCEL === "1") {
    return { allowed: false, remaining: 0, retryAfterSeconds: 60 };
  }

  const windowMs = windowSeconds * 1000;
  const bucket = memoryRateLimits.get(bucketKey);

  if (!bucket || nowMs - bucket.windowStartMs >= windowMs) {
    memoryRateLimits.set(bucketKey, { count: 1, windowStartMs: nowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: 0,
    };
  }

  if (bucket.count >= maxRequests) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((bucket.windowStartMs + windowMs - nowMs) / 1000)
    );
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  bucket.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.count),
    retryAfterSeconds: 0,
  };
}

export interface SpendGuardResult {
  allowed: boolean;
  dailySpendUsd: number;
  capUsd: number;
}

/**
 * Atomically checks and reserves worst-case LLM cost against the hard daily cap ($4.80/day).
 * Uses Postgres `atomic_reserve_daily_spend` RPC and fails closed on DB error so
 * concurrent serverless invocations cannot exceed the $5/day safety limit.
 */
export async function checkAndReserveDailySpend(
  reserveUsd: number = GEMINI_INTAKE_CONFIG.worstCaseCostPerCallUsd,
  capUsd: number = GEMINI_INTAKE_CONFIG.dailySpendCapUsd,
  dateKey: string = getUtcDateKey()
): Promise<SpendGuardResult> {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    try {
      const { data, error } = await supabase.rpc("atomic_reserve_daily_spend", {
        p_date: dateKey,
        p_reserve: reserveUsd,
        p_cap: capUsd,
      });

      const row = Array.isArray(data) ? data[0] : data;
      if (!error && row) {
        return {
          allowed: Boolean(row.allowed),
          dailySpendUsd: Number(row.daily_spend ?? capUsd),
          capUsd,
        };
      }
      // Fail closed when Supabase is configured and RPC errors
      return { allowed: false, dailySpendUsd: capUsd, capUsd };
    } catch {
      return { allowed: false, dailySpendUsd: capUsd, capUsd };
    }
  }

  if (process.env.VERCEL === "1") {
    return { allowed: false, dailySpendUsd: capUsd, capUsd };
  }

  const entry = memoryDailySpend.get(dateKey) ?? { spendUsd: 0, requests: 0 };
  if (entry.spendUsd + reserveUsd > capUsd) {
    return { allowed: false, dailySpendUsd: entry.spendUsd, capUsd };
  }

  entry.spendUsd += reserveUsd;
  entry.requests += 1;
  memoryDailySpend.set(dateKey, entry);

  return { allowed: true, dailySpendUsd: entry.spendUsd, capUsd };
}

/**
 * Reconciles a worst-case pre-reservation against actual Gemini usageMetadata cost
 * atomically in Postgres so the daily cap ledger tracks true spend.
 */
export async function reconcileActualDailySpend(
  actualCostUsd: number,
  reservedCostUsd: number,
  dateKey: string = getUtcDateKey()
): Promise<void> {
  const delta = actualCostUsd - reservedCostUsd;
  if (!Number.isFinite(delta) || Math.abs(delta) < 1e-6) return;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      await supabase.rpc("atomic_reconcile_daily_spend", {
        p_date: dateKey,
        p_delta: delta,
      });
    } catch {
      // Non-fatal: worst-case reservation remains conservatively counted
    }
    return;
  }

  const entry = memoryDailySpend.get(dateKey);
  if (entry) {
    entry.spendUsd = Math.max(0, entry.spendUsd + delta);
  }
}

export async function getDailySpendStatus(
  capUsd: number = GEMINI_INTAKE_CONFIG.dailySpendCapUsd,
  dateKey: string = getUtcDateKey()
): Promise<{ dailySpendUsd: number; remainingUsd: number; capUsd: number }> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { data: row } = await supabase
        .from("usage_guards")
        .select("estimated_spend_usd")
        .eq("date_utc", dateKey)
        .maybeSingle();
      const spend = row ? Number(row.estimated_spend_usd) : 0;
      return {
        dailySpendUsd: Number(spend.toFixed(4)),
        remainingUsd: Number(Math.max(0, capUsd - spend).toFixed(4)),
        capUsd,
      };
    } catch {
      return { dailySpendUsd: capUsd, remainingUsd: 0, capUsd };
    }
  }
  const spend = memoryDailySpend.get(dateKey)?.spendUsd ?? 0;
  return {
    dailySpendUsd: Number(spend.toFixed(4)),
    remainingUsd: Number(Math.max(0, capUsd - spend).toFixed(4)),
    capUsd,
  };
}
