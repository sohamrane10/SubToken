import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  resetInMemoryGuardsForTests,
} from "@/lib/abuse/guards";
import { calculatePortfolioReport } from "@/lib/cost-engine";
import { toPublicReportRecord } from "@/lib/reports/repository";
import { SaveReportAndLeadSchema } from "@/lib/schemas/leads";
import type { WorkloadLineInput } from "@/types/workload";

const SAMPLE_LINES: WorkloadLineInput[] = [
  {
    id: "line-1",
    label: "Customer Support",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 2000,
    avgOutputTokens: 400,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 60,
    batchEligibleShare: 0,
  },
];

describe("lead capture & public report privacy", () => {
  beforeEach(() => {
    resetInMemoryGuardsForTests();
  });

  it("validates lead capture email and rejects malformed addresses", () => {
    const valid = SaveReportAndLeadSchema.safeParse({
      email: "founder@example.com",
      companyName: "Acme AI",
      role: "CTO",
      monthlySpendBand: "$2,000 – $10,000/mo",
      lines: SAMPLE_LINES,
    });
    expect(valid.success).toBe(true);

    const invalid = SaveReportAndLeadSchema.safeParse({
      email: "not-an-email",
      lines: SAMPLE_LINES,
    });
    expect(invalid.success).toBe(false);
  });

  it("strips email and companyName completely from PublicReportRecord", () => {
    const report = calculatePortfolioReport(SAMPLE_LINES);
    const pub = toPublicReportRecord(
      "abc12345",
      "2026-12-15T00:00:00.000Z",
      SAMPLE_LINES,
      report
    );

    const serialized = JSON.stringify(pub);
    expect(serialized).not.toContain("founder@example.com");
    expect(serialized).not.toContain("Acme AI");
    expect(pub).not.toHaveProperty("email");
    expect(pub).not.toHaveProperty("companyName");
    expect(pub.report.totals.annualSavingsTotal).toBeGreaterThan(0);
  });

  it("rate-limits lead submissions per IP after 5 attempts per hour", async () => {
    for (let i = 0; i < 5; i++) {
      const attempt = await checkRateLimit("leads:9.9.9.9", 5, 3600, 1_000_000 + i);
      expect(attempt.allowed).toBe(true);
    }
    const blocked = await checkRateLimit("leads:9.9.9.9", 5, 3600, 1_000_010);
    expect(blocked.allowed).toBe(false);
  });
});
