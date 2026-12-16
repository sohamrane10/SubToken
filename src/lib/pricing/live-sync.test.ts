import { beforeEach, describe, expect, it, vi } from "vitest";
import { MODEL_CATALOG } from "@/data/models";
import {
  applyCachedPricingRows,
  getLiveCatalog,
  mergeOpenRouterPricing,
  parseOpenRouterModelsPayload,
  resetLivePricingMemoryCache,
  type LivePricingRow,
} from "./live-sync";

describe("live pricing sync", () => {
  beforeEach(() => {
    resetLivePricingMemoryCache();
    vi.restoreAllMocks();
  });

  it("parses valid OpenRouter entries and skips negative or malformed feed items", () => {
    const parsed = parseOpenRouterModelsPayload({
      data: [
        {
          id: "openai/gpt-6.3-astra",
          pricing: {
            prompt: "0.0000075",
            completion: "0.0000375",
            input_cache_read: "0.0000004",
          },
        },
        {
          id: "openrouter/auto",
          pricing: {
            prompt: "-1",
            completion: "-1",
          },
        },
        {
          id: "",
          pricing: { prompt: "0.000001", completion: "0.000002" },
        },
      ],
    });

    expect(parsed).toHaveLength(1);
    expect(parsed[0].id).toBe("openai/gpt-6.3-astra");
    expect(parsed[0].pricing.prompt).toBeCloseTo(0.0000075, 10);
  });

  it("merges OpenRouter rates, cache read, batch discount, and preserves unmapped models", () => {
    const { catalog, updatedIds } = mergeOpenRouterPricing(
      MODEL_CATALOG,
      [
        {
          id: "openai/gpt-6.3-astra",
          pricing: {
            prompt: 0.000009,
            completion: 0.000042,
            input_cache_read: 0.00000045,
          },
        },
        {
          id: "anthropic/claude-sonnet-5.5",
          pricing: {
            prompt: 0.0000035,
            completion: 0.000016,
            input_cache_read: 0.00000035,
          },
        },
        {
          id: "anthropic/claude-sonnet-5.5:batch",
          pricing: {
            prompt: 0.00000175,
            completion: 0.000008,
          },
        },
      ],
      "2026-12-16T18:00:00.000Z"
    );

    expect(updatedIds).toContain("gpt-6.3-astra");
    expect(updatedIds).toContain("claude-sonnet-5-5");

    const gpt = catalog.find((m) => m.id === "gpt-6.3-astra")!;
    expect(gpt.inputPer1M).toBe(9);
    expect(gpt.outputPer1M).toBe(42);
    expect(gpt.caching.readPer1M).toBe(0.45);
    expect(gpt.rateStatus).toBe("verified");
    expect(gpt.pricingCheckedAt).toBe("2026-12-16");

    const sonnet = catalog.find((m) => m.id === "claude-sonnet-5-5")!;
    expect(sonnet.inputPer1M).toBe(3.5);
    expect(sonnet.outputPer1M).toBe(16);
    expect(sonnet.batchDiscount).toBe(0.5);

    const groqModel = catalog.find((m) => m.provider === "groq")!;
    const baseGroq = MODEL_CATALOG.find((m) => m.id === groqModel.id)!;
    expect(groqModel.openRouterId).toBeUndefined();
    expect(groqModel.inputPer1M).toBe(baseGroq.inputPer1M);
    expect(groqModel.outputPer1M).toBe(baseGroq.outputPer1M);
    expect(updatedIds).not.toContain(groqModel.id);
  });

  it("applies cached Supabase pricing rows accurately", () => {
    const rows: LivePricingRow[] = [
      {
        model_id: "gemini-3.5-flash-lite",
        input_per_1m: 0.12,
        output_per_1m: 0.48,
        cache_read_per_1m: 0.012,
        cache_write_per_1m: 0.12,
        batch_discount: 0.5,
        rate_status: "verified",
        source_name: "openrouter-live",
        source_url: "https://openrouter.ai/api/v1/models",
        synced_at: "2026-12-16T12:00:00.000Z",
      },
    ];

    const applied = applyCachedPricingRows(MODEL_CATALOG, rows);
    expect(applied.appliedCount).toBe(1);
    expect(applied.latestSyncedAt).toBe("2026-12-16T12:00:00.000Z");

    const flashLite = applied.catalog.find((m) => m.id === "gemini-3.5-flash-lite")!;
    expect(flashLite.inputPer1M).toBe(0.12);
    expect(flashLite.outputPer1M).toBe(0.48);
    expect(flashLite.caching.readPer1M).toBe(0.012);
    expect(flashLite.rateStatus).toBe("verified");
  });

  it("falls back cleanly to static catalog when OpenRouter returns HTTP 503", async () => {
    const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    try {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response("Service Unavailable", { status: 503 })
      ) as unknown as typeof fetch;

      const result = await getLiveCatalog({
        forceRefresh: true,
        fetchImpl: mockFetch,
      });

      expect(result.source).toBe("static-fallback");
      expect(result.catalog).toHaveLength(MODEL_CATALOG.length);
      expect(result.warning).toContain("503");
    } finally {
      if (originalUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
      if (originalKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
    }
  });

  it("returns openrouter-live snapshot when OpenRouter feed succeeds", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              id: "google/gemini-3.5-flash-lite",
              pricing: {
                prompt: "0.00000011",
                completion: "0.00000044",
                input_cache_read: "0.000000011",
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    ) as unknown as typeof fetch;

    const result = await getLiveCatalog({
      forceRefresh: true,
      fetchImpl: mockFetch,
      nowMs: Date.parse("2026-12-16T15:00:00.000Z"),
    });

    expect(result.source).toBe("openrouter-live");
    expect(result.updatedCount).toBe(1);
    const updated = result.catalog.find((m) => m.id === "gemini-3.5-flash-lite")!;
    expect(updated.inputPer1M).toBe(0.11);
    expect(updated.outputPer1M).toBe(0.44);
  });
});
