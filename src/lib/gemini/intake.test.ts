import { beforeEach, describe, expect, it } from "vitest";
import {
  checkAndReserveDailySpend,
  checkRateLimit,
  resetInMemoryGuardsForTests,
} from "@/lib/abuse/guards";
import { extractWorkloadFromPlainEnglish } from "@/lib/gemini/intake";
import { parseAndNormalizeIntakeJson } from "@/lib/schemas/intake";

describe("Gemini plain-English intake & validation", () => {
  beforeEach(() => {
    resetInMemoryGuardsForTests();
  });

  it("parses and validates structured JSON output with inferredFields preserved", async () => {
    const mockJson = JSON.stringify({
      lines: [
        {
          label: "Support Bot",
          provider: "openai",
          modelId: "gpt-6.2-sol",
          requestsPerMonth: 40000,
          avgInputTokens: 2500,
          avgOutputTokens: 400,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 60,
          batchEligibleShare: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens", "repeatedPrefixShare"],
        },
        {
          label: "Nightly Ticket Tagging",
          provider: "openai",
          modelId: "gpt-6.2-sol",
          requestsPerMonth: 200000,
          avgInputTokens: 500,
          avgOutputTokens: 50,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixShare: 30,
          batchEligibleShare: 100,
          inferredFields: ["avgInputTokens", "avgOutputTokens", "batchEligibleShare"],
        },
      ],
    });

    const outcome = await extractWorkloadFromPlainEnglish(
      "We run a support bot on GPT-4-class models, 40k chats/mo, plus nightly tagging of 200k tickets.",
      { extractJson: async () => mockJson }
    );

    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.lines).toHaveLength(2);
      expect(outcome.lines[0].inferredFields).toContain("repeatedPrefixShare");
      expect(outcome.lines[1].batchEligibleShare).toBe(100);
    }
  });

  it("rejects malformed JSON and schema-violating payloads cleanly", () => {
    const malformed = parseAndNormalizeIntakeJson("{not-valid-json");
    expect(malformed.ok).toBe(false);

    const invalidSchema = parseAndNormalizeIntakeJson(
      JSON.stringify({
        lines: [
          {
            label: "Broken",
            provider: "openai",
            modelId: "gpt-6.2-sol",
            requestsPerMonth: -10,
            avgInputTokens: 1000,
            avgOutputTokens: 200,
            taskType: "invalid_task",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 150,
            batchEligibleShare: 0,
            inferredFields: [],
          },
        ],
      })
    );
    expect(invalidSchema.ok).toBe(false);
  });

  it("normalizes unknown modelId for a valid provider and flags modelId as inferred", () => {
    const result = parseAndNormalizeIntakeJson(
      JSON.stringify({
        lines: [
          {
            label: "Legacy GPT-4 call",
            provider: "openai",
            modelId: "gpt-4-turbo-nonexistent",
            requestsPerMonth: 10000,
            avgInputTokens: 1500,
            avgOutputTokens: 300,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 20,
            batchEligibleShare: 0,
            inferredFields: ["avgInputTokens"],
          },
        ],
      })
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines[0].modelId).toBe("gpt-6.3-astra");
      expect(result.lines[0].inferredFields).toContain("modelId");
    }
  });

  it("falls back gracefully on timeout or missing Gemini client", async () => {
    const noClientOutcome = await extractWorkloadFromPlainEnglish("test prompt", null);
    expect(noClientOutcome.ok).toBe(false);
    expect(noClientOutcome.fallback).toBe(true);

    const timeoutOutcome = await extractWorkloadFromPlainEnglish(
      "test prompt",
      {
        extractJson: async (_desc, signal) =>
          new Promise((_resolve, reject) => {
            signal.addEventListener("abort", () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });
          }),
      },
      20
    );

    expect(timeoutOutcome.ok).toBe(false);
    expect(timeoutOutcome.fallback).toBe(true);
    if (!timeoutOutcome.ok) {
      expect(timeoutOutcome.reason.toLowerCase()).toContain("timed out");
    }
  });

  it("enforces the hard daily LLM spend cap and per-IP rate limiting", async () => {
    // 2 calls at $2.50 against $4.80 cap: first allowed, second blocked
    const first = await checkAndReserveDailySpend(2.5, 4.8, "2026-12-15");
    const second = await checkAndReserveDailySpend(2.5, 4.8, "2026-12-15");
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(false);

    // Rate limit 2 per window
    const r1 = await checkRateLimit("intake:1.2.3.4", 2, 3600, 1_000_000);
    const r2 = await checkRateLimit("intake:1.2.3.4", 2, 3600, 1_001_000);
    const r3 = await checkRateLimit("intake:1.2.3.4", 2, 3600, 1_002_000);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
  });
});
