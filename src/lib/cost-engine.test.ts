import { describe, expect, it } from "vitest";
import {
  METERLINE_COMMITTED_DISCOUNT,
  calculateLineBreakdown,
  calculateMonthlyTokenCost,
  calculatePortfolioReport,
} from "@/lib/cost-engine";
import { getModelById } from "@/data/models";
import { WorkloadPortfolioSchema } from "@/lib/schemas/workload";
import type { WorkloadLineInput } from "@/types/workload";

function makeLine(overrides: Partial<WorkloadLineInput> = {}): WorkloadLineInput {
  return {
    id: "line-1",
    label: "Support Bot",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 100_000,
    avgInputTokens: 2000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 60,
    batchEligibleShare: 0,
    ...overrides,
  };
}

describe("deterministic cost engine", () => {
  it("computes exact baseline monthly cost from published per-1M rates", () => {
    const model = getModelById("gpt-6.3-astra")!;
    // 100k * 2000 = 200M input -> 200 * $8 = $1,600
    // 100k * 500 = 50M output -> 50 * $40 = $2,000
    // Total = $3,600
    const cost = calculateMonthlyTokenCost(model, 100_000, 2000, 500);
    expect(cost).toBeCloseTo(3600, 6);
  });

  it("proves levers never double-count: sum of lever savings equals baseline minus final cost", () => {
    const line = makeLine({
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 200_000,
      avgInputTokens: 3000,
      avgOutputTokens: 600,
      taskType: "rag_qa",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 70,
      batchEligibleShare: 50,
    });

    const result = calculateLineBreakdown(line);
    const summedLevers =
      result.levers.downgradeSavings +
      result.levers.routingSavings +
      result.levers.cachingSavings +
      result.levers.batchSavings +
      result.levers.meterlineSavings;

    expect(summedLevers).toBeCloseTo(result.totalMonthlySavings, 6);
    expect(result.currentMonthlyCost - summedLevers).toBeCloseTo(
      result.totalOptimizedMonthlyCost,
      6
    );
    expect(result.totalMonthlySavings).toBeLessThanOrEqual(
      result.currentMonthlyCost
    );
    // Caching must be evaluated on the recommended model's rate, not GPT-6.3 Astra's $8/1M input
    expect(result.recommendedModel.id).not.toBe("gpt-6.3-astra");
    expect(result.levers.cachingSavings).toBeLessThan(result.afterRoutingCost);
  });

  it("enforces task quality floors: agentic_multi_step never recommends Tier 3 small models", () => {
    const line = makeLine({
      modelId: "gpt-6.3-astra",
      taskType: "agentic_multi_step",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    });

    const result = calculateLineBreakdown(line);
    expect(result.recommendedModel.qualityTier).not.toBe("small");
    for (const option of result.topThreeOptions) {
      expect(option.model.qualityTier).not.toBe("small");
    }
  });

  it("skips prompt caching when repeated prefix is below provider minimum token threshold", () => {
    const line = makeLine({
      provider: "anthropic",
      modelId: "claude-opus-5-5",
      qualityRequirement: "must_stay_frontier",
      taskType: "summarisation",
      avgInputTokens: 1000,
      repeatedPrefixShare: 50, // 500 tokens < 1024 minimum
      batchEligibleShare: 0,
    });

    const result = calculateLineBreakdown(line);
    expect(result.levers.cachingSavings).toBe(0);
    expect(result.cachingNote).toContain("below");
  });

  it("does not stack batch and caching on non-stacking Groq models", () => {
    const line = makeLine({
      provider: "groq",
      modelId: "openai/gpt-oss-120b",
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      requestsPerMonth: 100_000,
      avgInputTokens: 2000,
      avgOutputTokens: 400,
      repeatedPrefixShare: 50, // 1000 tokens >= 256 min
      batchEligibleShare: 100, // 100% batch eligible
    });

    const result = calculateLineBreakdown(line);
    // When 100% of traffic is batched on a non-stacking provider, total DIY cost must be >= 50% of uncached cost
    expect(result.diyOptimizedMonthlyCost).toBeGreaterThanOrEqual(
      result.afterDowngradeCost * 0.5 - 1e-6
    );
  });

  it("applies Meterline 20% committed capacity discount only on post-optimization residual spend", () => {
    const line = makeLine({
      provider: "mistral",
      modelId: "ministral-3-3b",
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      requestsPerMonth: 10_000,
      avgInputTokens: 500,
      avgOutputTokens: 100,
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    });

    const result = calculateLineBreakdown(line);
    expect(result.levers.downgradeSavings).toBe(0);
    expect(result.levers.meterlineSavings).toBeCloseTo(
      result.diyOptimizedMonthlyCost * METERLINE_COMMITTED_DISCOUNT,
      6
    );
    expect(result.totalOptimizedMonthlyCost).toBeCloseTo(
      result.diyOptimizedMonthlyCost * (1 - METERLINE_COMMITTED_DISCOUNT),
      6
    );
  });

  it("classifies high_savings (>= $1,000/mo) and already_lean (< $50/mo) thresholds accurately", () => {
    const highReport = calculatePortfolioReport([
      makeLine({
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 250_000,
        avgInputTokens: 2500,
        avgOutputTokens: 500,
      }),
    ]);
    expect(highReport.totals.monthlySavingsTotal).toBeGreaterThanOrEqual(1000);
    expect(highReport.tierSignal).toBe("high_savings");

    const leanReport = calculatePortfolioReport([
      makeLine({
        provider: "mistral",
        modelId: "ministral-3-3b",
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        requestsPerMonth: 50_000,
        avgInputTokens: 400,
        avgOutputTokens: 100,
        repeatedPrefixShare: 0,
        batchEligibleShare: 0,
      }),
    ]);
    expect(leanReport.totals.monthlySavingsTotal).toBeLessThan(50);
    expect(leanReport.tierSignal).toBe("already_lean");
  });

  it("validates workload payloads with Zod and rejects invalid token or percentage ranges", () => {
    const valid = WorkloadPortfolioSchema.safeParse([makeLine()]);
    expect(valid.success).toBe(true);

    const invalid = WorkloadPortfolioSchema.safeParse([
      makeLine({ repeatedPrefixShare: 150 }),
    ]);
    expect(invalid.success).toBe(false);
  });

  it("never routes to a small model when qualityRequirement is must_stay_frontier", () => {
    const line = makeLine({
      modelId: "gpt-6.3-astra",
      taskType: "chat",
      qualityRequirement: "must_stay_frontier",
      routingSplitPct: 40,
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    });

    const result = calculateLineBreakdown(line);
    expect(result.recommendedModel.qualityTier).toBe("frontier");
    expect(result.routingAssumedSplitPct).toBe(0);
    expect(result.levers.routingSavings).toBe(0);
    expect(result.routingRationale).toContain("must stay frontier");

    const portfolio = calculatePortfolioReport([line]);
    expect(portfolio.scenarios.aggressive.monthlySavings).toBeCloseTo(
      portfolio.scenarios.expected.monthlySavings,
      4
    );
  });

  it("enforces hard cache threshold consistency across primary and routed cohorts", () => {
    // Repro: 2000 input * 50% = 1000 prefix tokens (< 1024 Mistral & GPT-6 Luna min)
    const noRouting = calculateLineBreakdown(
      makeLine({
        modelId: "gpt-6.3-astra",
        avgInputTokens: 2000,
        repeatedPrefixShare: 50,
        routingSplitPct: 0,
      })
    );
    expect(noRouting.levers.cachingSavings).toBe(0);
    expect(noRouting.cachingNote).toContain("$0 saved");

    const withRouting = calculateLineBreakdown(
      makeLine({
        modelId: "gpt-6.3-astra",
        avgInputTokens: 2000,
        repeatedPrefixShare: 50,
        routingSplitPct: 40,
      })
    );
    expect(withRouting.levers.cachingSavings).toBe(0);
    expect(withRouting.cachingNote).toContain("Primary (Mistral Large 4)");
    expect(withRouting.cachingNote).toContain("Routed (GPT-6 Luna)");
    expect(withRouting.cachingNote).toContain("$0 saved");
  });

  it("supports configurable routingSplitPct and optional includeMeterlineDiscount", () => {
    const line = makeLine({
      modelId: "gpt-6.3-astra",
      routingSplitPct: 15,
    });
    const noMeterline = calculatePortfolioReport([line], {
      includeMeterlineDiscount: false,
    });
    expect(noMeterline.lines[0].routingAssumedSplitPct).toBe(15);
    expect(noMeterline.totals.levers.meterlineSavings).toBe(0);
    expect(noMeterline.totals.optimizedMonthlyCost).toBeCloseTo(
      noMeterline.totals.diyOptimizedMonthlyCost,
      6
    );
  });

  it("computes conservative <= expected <= aggressive scenarios and quality validation notes", () => {
    const report = calculatePortfolioReport([makeLine()]);
    expect(report.scenarios.conservative.monthlySavings).toBeLessThanOrEqual(
      report.scenarios.expected.monthlySavings
    );
    expect(report.scenarios.expected.monthlySavings).toBeLessThanOrEqual(
      report.scenarios.aggressive.monthlySavings
    );
    expect(report.lines[0].qualityValidationNote).toContain("Cross-tier switch");
  });
});
