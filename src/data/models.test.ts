import { describe, expect, it } from "vitest";
import { MODEL_CATALOG, PROVIDERS } from "@/data/models";

describe("MODEL_CATALOG integrity", () => {
  it("supports at least six providers with flagship, mid, and small models each", () => {
    expect(PROVIDERS.length).toBeGreaterThanOrEqual(6);

    for (const provider of PROVIDERS) {
      const models = MODEL_CATALOG.filter((m) => m.provider === provider.id);
      const classes = new Set(models.map((m) => m.modelClass));
      expect(classes.has("flagship")).toBe(true);
      expect(classes.has("mid")).toBe(true);
      expect(classes.has("small")).toBe(true);
    }
  });

  it("has valid non-negative pricing and cache invariants for every model", () => {
    for (const model of MODEL_CATALOG) {
      expect(model.inputPer1M).toBeGreaterThan(0);
      expect(model.outputPer1M).toBeGreaterThan(0);
      expect(model.batchDiscount).toBeGreaterThanOrEqual(0);
      expect(model.batchDiscount).toBeLessThanOrEqual(0.75);
      if (model.caching.supported) {
        expect(model.caching.readPer1M).toBeLessThanOrEqual(model.inputPer1M);
      }
    }
  });
});
