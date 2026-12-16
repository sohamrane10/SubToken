import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  resetInMemoryGuardsForTests,
} from "@/lib/abuse/guards";
import {
  SPOT_CHECK_CONFIG,
  SpotCheckRequestSchema,
  computeResponseSimilarityPct,
} from "@/lib/schemas/spot-check";

describe("live spot-check schema & tight abuse caps", () => {
  beforeEach(() => {
    resetInMemoryGuardsForTests();
  });

  it("validates prompt length and known catalog model IDs", () => {
    const valid = SpotCheckRequestSchema.safeParse({
      prompt: "Classify this support ticket into billing or bug.",
      currentModelId: "gpt-6.3-astra",
      recommendedModelId: "gpt-6-luna",
    });
    expect(valid.success).toBe(true);

    const tooLong = SpotCheckRequestSchema.safeParse({
      prompt: "a".repeat(SPOT_CHECK_CONFIG.maxPromptChars + 1),
      currentModelId: "gpt-6.3-astra",
      recommendedModelId: "gpt-6-luna",
    });
    expect(tooLong.success).toBe(false);

    const unknownModel = SpotCheckRequestSchema.safeParse({
      prompt: "Hello world",
      currentModelId: "nonexistent-model",
      recommendedModelId: "gpt-6-luna",
    });
    expect(unknownModel.success).toBe(false);
  });

  it("enforces tight IP rate limiting (3 spot-checks per hour)", async () => {
    for (let i = 0; i < SPOT_CHECK_CONFIG.maxRequestsPerIpPerHour; i++) {
      const res = await checkRateLimit(
        "spotcheck:10.0.0.1",
        SPOT_CHECK_CONFIG.maxRequestsPerIpPerHour,
        3600,
        1_000_000 + i
      );
      expect(res.allowed).toBe(true);
    }

    const blocked = await checkRateLimit(
      "spotcheck:10.0.0.1",
      SPOT_CHECK_CONFIG.maxRequestsPerIpPerHour,
      3600,
      1_000_010
    );
    expect(blocked.allowed).toBe(false);
  });

  it("computes deterministic Jaccard keyword similarity across model responses", () => {
    const high = computeResponseSimilarityPct(
      "Urgency high. Invoice 4491 billing issue resolved.",
      "High urgency billing alert for invoice 4491 resolved."
    );
    const low = computeResponseSimilarityPct(
      "Urgency high invoice 4491 billing.",
      "Weather sunny tomorrow afternoon."
    );
    expect(high).toBeGreaterThan(40);
    expect(low).toBe(0);
  });
});
