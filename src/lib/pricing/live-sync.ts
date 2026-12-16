import { z } from "zod";
import { MODEL_CATALOG } from "@/data/models";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import type { ModelSpec } from "@/types/workload";

export const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";
export const PRICING_SYNC_TTL_MS = 6 * 60 * 60 * 1000;

const OpenRouterPricingSchema = z.object({
  prompt: z.coerce.number().finite().nonnegative(),
  completion: z.coerce.number().finite().nonnegative(),
  input_cache_read: z.coerce.number().finite().nonnegative().optional(),
  input_cache_write: z.coerce.number().finite().nonnegative().optional(),
});

export const OpenRouterModelSchema = z.object({
  id: z.string().min(1),
  pricing: OpenRouterPricingSchema,
});

export type OpenRouterModelEntry = z.infer<typeof OpenRouterModelSchema>;

export interface LivePricingRow {
  model_id: string;
  input_per_1m: number;
  output_per_1m: number;
  cache_read_per_1m: number | null;
  cache_write_per_1m: number | null;
  batch_discount: number | null;
  rate_status: "verified" | "estimated";
  source_name: string;
  source_url: string;
  synced_at: string;
}

export interface LiveCatalogResult {
  catalog: ModelSpec[];
  lastSyncedAt: string | null;
  source: "supabase-cache" | "openrouter-live" | "static-fallback";
  updatedCount: number;
  warning?: string;
}

interface MemoryPricingSnapshot {
  result: LiveCatalogResult;
  fetchedAtMs: number;
}

let memorySnapshot: MemoryPricingSnapshot | null = null;

export function resetLivePricingMemoryCache(): void {
  memorySnapshot = null;
}

function roundUsdPer1M(perTokenUsd: number): number {
  return Math.round(perTokenUsd * 1_000_000 * 1_000_000) / 1_000_000;
}

function cloneModel(model: ModelSpec): ModelSpec {
  return {
    ...model,
    caching: { ...model.caching },
    supportedTasks: [...model.supportedTasks],
  };
}

export function parseOpenRouterModelsPayload(payload: unknown): OpenRouterModelEntry[] {
  const outer = z.object({ data: z.array(z.unknown()) }).safeParse(payload);
  if (!outer.success) {
    throw new Error("OpenRouter models payload is missing a valid data array.");
  }

  const parsed: OpenRouterModelEntry[] = [];
  for (const item of outer.data.data) {
    const entry = OpenRouterModelSchema.safeParse(item);
    if (entry.success) {
      parsed.push(entry.data);
    }
  }
  return parsed;
}

export function mergeOpenRouterPricing(
  baseCatalog: ModelSpec[],
  openRouterModels: OpenRouterModelEntry[],
  nowIso: string = new Date().toISOString()
): { catalog: ModelSpec[]; updatedIds: string[] } {
  const byId = new Map<string, OpenRouterModelEntry>();
  for (const entry of openRouterModels) {
    byId.set(entry.id, entry);
  }

  const checkedDate = nowIso.slice(0, 10);
  const updatedIds: string[] = [];

  const catalog = baseCatalog.map((baseModel) => {
    const next = cloneModel(baseModel);
    if (!next.openRouterId) {
      return next;
    }

    const entry = byId.get(next.openRouterId);
    if (!entry) {
      return next;
    }

    const inputPer1M = roundUsdPer1M(entry.pricing.prompt);
    const outputPer1M = roundUsdPer1M(entry.pricing.completion);
    if (inputPer1M <= 0 || outputPer1M <= 0) {
      return next;
    }

    const prevInputPer1M = next.inputPer1M;
    next.inputPer1M = inputPer1M;
    next.outputPer1M = outputPer1M;

    if (next.caching.supported) {
      if (entry.pricing.input_cache_read !== undefined) {
        next.caching.readPer1M = roundUsdPer1M(entry.pricing.input_cache_read);
      }

      if (
        entry.pricing.input_cache_write !== undefined &&
        entry.pricing.input_cache_write > 0
      ) {
        next.caching.writePer1M = roundUsdPer1M(entry.pricing.input_cache_write);
      } else if (prevInputPer1M > 0 && next.caching.writePer1M > prevInputPer1M) {
        const writeRatio = next.caching.writePer1M / prevInputPer1M;
        next.caching.writePer1M =
          Math.round(inputPer1M * writeRatio * 1_000_000) / 1_000_000;
      } else {
        next.caching.writePer1M = inputPer1M;
      }
    }

    if (next.openRouterBatchId) {
      const batchEntry = byId.get(next.openRouterBatchId);
      if (batchEntry && batchEntry.pricing.prompt > 0 && batchEntry.pricing.completion > 0) {
        const batchInputPer1M = roundUsdPer1M(batchEntry.pricing.prompt);
        const batchOutputPer1M = roundUsdPer1M(batchEntry.pricing.completion);
        const inputDiscount = 1 - batchInputPer1M / inputPer1M;
        const outputDiscount = 1 - batchOutputPer1M / outputPer1M;
        const avgDiscount = (inputDiscount + outputDiscount) / 2;
        if (avgDiscount >= 0.05 && avgDiscount <= 0.9) {
          next.batchDiscount = Math.round(avgDiscount * 100) / 100;
        }
      }
    }

    next.rateStatus = "verified";
    next.pricingCheckedAt = checkedDate;
    updatedIds.push(next.id);
    return next;
  });

  return { catalog, updatedIds };
}

export function applyCachedPricingRows(
  baseCatalog: ModelSpec[],
  rows: LivePricingRow[]
): { catalog: ModelSpec[]; appliedCount: number; latestSyncedAt: string | null } {
  const rowMap = new Map<string, LivePricingRow>();
  let latestMs = 0;
  let latestSyncedAt: string | null = null;

  for (const row of rows) {
    rowMap.set(row.model_id, row);
    const ts = Date.parse(row.synced_at);
    if (Number.isFinite(ts) && ts > latestMs) {
      latestMs = ts;
      latestSyncedAt = row.synced_at;
    }
  }

  let appliedCount = 0;
  const catalog = baseCatalog.map((baseModel) => {
    const next = cloneModel(baseModel);
    const cached = rowMap.get(next.id);
    if (!cached) {
      return next;
    }

    const inputPer1M = Number(cached.input_per_1m);
    const outputPer1M = Number(cached.output_per_1m);
    if (Number.isFinite(inputPer1M) && inputPer1M > 0) {
      next.inputPer1M = inputPer1M;
    }
    if (Number.isFinite(outputPer1M) && outputPer1M > 0) {
      next.outputPer1M = outputPer1M;
    }
    if (next.caching.supported) {
      if (
        cached.cache_read_per_1m !== null &&
        Number.isFinite(Number(cached.cache_read_per_1m))
      ) {
        next.caching.readPer1M = Number(cached.cache_read_per_1m);
      }
      if (
        cached.cache_write_per_1m !== null &&
        Number.isFinite(Number(cached.cache_write_per_1m)) &&
        Number(cached.cache_write_per_1m) > 0
      ) {
        next.caching.writePer1M = Number(cached.cache_write_per_1m);
      }
    }
    if (
      cached.batch_discount !== null &&
      Number.isFinite(Number(cached.batch_discount))
    ) {
      next.batchDiscount = Number(cached.batch_discount);
    }

    next.rateStatus = cached.rate_status === "estimated" ? "estimated" : "verified";
    next.pricingCheckedAt = cached.synced_at.slice(0, 10);
    appliedCount += 1;
    return next;
  });

  return { catalog, appliedCount, latestSyncedAt };
}

export async function fetchOpenRouterModels(
  fetchImpl: typeof fetch = fetch
): Promise<OpenRouterModelEntry[]> {
  const response = await fetchImpl(OPENROUTER_MODELS_URL, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });

  if (!response.ok) {
    throw new Error(`OpenRouter pricing feed returned HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as unknown;
  return parseOpenRouterModelsPayload(payload);
}

export async function syncLivePricingToSupabase(
  catalog: ModelSpec[],
  sourceUrl: string = OPENROUTER_MODELS_URL,
  syncedAtIso: string = new Date().toISOString()
): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return false;
  }

  const rows: LivePricingRow[] = catalog.map((model) => ({
    model_id: model.id,
    input_per_1m: model.inputPer1M,
    output_per_1m: model.outputPer1M,
    cache_read_per_1m: model.caching.supported ? model.caching.readPer1M : null,
    cache_write_per_1m: model.caching.supported ? model.caching.writePer1M : null,
    batch_discount: model.batchDiscount,
    rate_status: model.rateStatus,
    source_name: model.openRouterId ? "openrouter-live" : "provider-verified-catalog",
    source_url: model.openRouterId ? sourceUrl : model.pricingUrl,
    synced_at: syncedAtIso,
  }));

  const { error } = await supabase
    .from("model_pricing")
    .upsert(rows, { onConflict: "model_id" });

  if (error) {
    console.warn("[pricing-sync] Failed to upsert model_pricing:", error.message);
    return false;
  }

  return true;
}

async function readSupabasePricingRows(): Promise<LivePricingRow[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("model_pricing")
    .select(
      "model_id,input_per_1m,output_per_1m,cache_read_per_1m,cache_write_per_1m,batch_discount,rate_status,source_name,source_url,synced_at"
    );

  if (error || !Array.isArray(data)) {
    return [];
  }

  return data as LivePricingRow[];
}

export async function getLiveCatalog(options?: {
  forceRefresh?: boolean;
  ttlMs?: number;
  fetchImpl?: typeof fetch;
  nowMs?: number;
}): Promise<LiveCatalogResult> {
  const forceRefresh = options?.forceRefresh ?? false;
  const ttlMs = options?.ttlMs ?? PRICING_SYNC_TTL_MS;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const nowMs = options?.nowMs ?? Date.now();

  if (
    !forceRefresh &&
    memorySnapshot &&
    nowMs - memorySnapshot.fetchedAtMs < ttlMs
  ) {
    return memorySnapshot.result;
  }

  let cachedRows: LivePricingRow[] = [];
  if (!forceRefresh) {
    try {
      cachedRows = await readSupabasePricingRows();
      if (cachedRows.length > 0) {
        const applied = applyCachedPricingRows(MODEL_CATALOG, cachedRows);
        const latestMs = applied.latestSyncedAt ? Date.parse(applied.latestSyncedAt) : 0;
        if (latestMs > 0 && nowMs - latestMs < ttlMs) {
          const result: LiveCatalogResult = {
            catalog: applied.catalog,
            lastSyncedAt: applied.latestSyncedAt,
            source: "supabase-cache",
            updatedCount: applied.appliedCount,
          };
          memorySnapshot = { result, fetchedAtMs: nowMs };
          return result;
        }
      }
    } catch (err) {
      console.warn("[pricing-sync] Supabase cache read failed:", err);
    }
  }

  try {
    const nowIso = new Date(nowMs).toISOString();
    const openRouterModels = await fetchOpenRouterModels(fetchImpl);
    const { catalog, updatedIds } = mergeOpenRouterPricing(
      MODEL_CATALOG,
      openRouterModels,
      nowIso
    );

    if (updatedIds.length > 0) {
      await syncLivePricingToSupabase(catalog, OPENROUTER_MODELS_URL, nowIso);
    }

    const result: LiveCatalogResult = {
      catalog,
      lastSyncedAt: nowIso,
      source: "openrouter-live",
      updatedCount: updatedIds.length,
    };
    memorySnapshot = { result, fetchedAtMs: nowMs };
    return result;
  } catch (err) {
    const warning =
      err instanceof Error ? err.message : "Live pricing refresh unavailable.";

    if (cachedRows.length === 0) {
      try {
        cachedRows = await readSupabasePricingRows();
      } catch {
        cachedRows = [];
      }
    }

    if (cachedRows.length > 0) {
      const applied = applyCachedPricingRows(MODEL_CATALOG, cachedRows);
      const fallbackCached: LiveCatalogResult = {
        catalog: applied.catalog,
        lastSyncedAt: applied.latestSyncedAt,
        source: "supabase-cache",
        updatedCount: applied.appliedCount,
        warning,
      };
      return fallbackCached;
    }

    return {
      catalog: MODEL_CATALOG.map(cloneModel),
      lastSyncedAt: null,
      source: "static-fallback",
      updatedCount: 0,
      warning,
    };
  }
}
