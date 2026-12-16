import { describe, expect, it } from "vitest";
import { SAMPLE_USAGE_CSV, parseUsageCsv } from "@/lib/import/usage-csv";

describe("OpenAI / Anthropic usage CSV importer", () => {
  it("parses and aggregates multi-day CSV rows by model with cache share", () => {
    const result = parseUsageCsv(SAMPLE_USAGE_CSV);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines).toHaveLength(3);
      const gpt4o = result.lines.find((l) => l.label === "CSV: gpt-4o");
      expect(gpt4o).toBeDefined();
      expect(gpt4o?.requestsPerMonth).toBe(40_000);
      expect(gpt4o?.modelId).toBe("gpt-6.2-sol");
      expect(gpt4o?.repeatedPrefixShare).toBeGreaterThan(0);
    }
  });

  it("supports OpenAI console column aliases (n_requests, n_context_tokens_total, n_generated_tokens_total)", () => {
    const openaiCsv = [
      "timestamp,snapshot_id,n_requests,n_context_tokens_total,n_generated_tokens_total",
      "2026-12-01,gpt-4,10000,20000000,5000000",
    ].join("\n");

    const result = parseUsageCsv(openaiCsv);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines[0].provider).toBe("openai");
      expect(result.lines[0].modelId).toBe("gpt-6.3-astra");
      expect(result.lines[0].avgInputTokens).toBe(2000);
      expect(result.lines[0].avgOutputTokens).toBe(500);
    }
  });

  it("rejects CSVs missing required token or model columns", () => {
    const bad = parseUsageCsv("date,cost\n2026-12-01,120.50");
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.error).toContain("Missing required CSV columns");
    }
  });
});
