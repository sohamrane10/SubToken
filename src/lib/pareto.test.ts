import { describe, expect, it } from "vitest";
import { computeParetoFrontier } from "@/lib/pareto";

describe("Pareto frontier multi-objective solver", () => {
  it("identifies Pareto-optimal models and flags dominated models accurately", () => {
    const frontier = computeParetoFrontier(0.8);
    const optimal = frontier.filter((p) => p.isParetoOptimal);
    const dominated = frontier.filter((p) => !p.isParetoOptimal);

    expect(optimal.length).toBeGreaterThanOrEqual(4);
    expect(dominated.length).toBeGreaterThanOrEqual(5);

    // Every optimal point must strictly improve intelligence as cost increases
    for (let i = 1; i < optimal.length; i++) {
      if (optimal[i].blendedCostPer1M > optimal[i - 1].blendedCostPer1M) {
        expect(optimal[i].intelligenceScore).toBeGreaterThan(
          optimal[i - 1].intelligenceScore
        );
      }
    }
  });
});
