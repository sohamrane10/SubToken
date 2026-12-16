import { MODEL_CATALOG } from "@/data/models";
import type { ModelSpec, QualityTier } from "@/types/workload";

export interface ParetoPoint {
  id: string;
  name: string;
  providerLabel: string;
  qualityTier: QualityTier;
  blendedCostPer1M: number;
  intelligenceScore: number;
  isParetoOptimal: boolean;
}

/**
 * Computes the cost-vs-quality Pareto frontier across all catalog models
 * using a configurable input/output token ratio (default 80% input / 20% output).
 * A model is Pareto-optimal if no other model has both lower cost and >= score
 * (with at least one strict improvement).
 */
export function computeParetoFrontier(
  inputShare: number = 0.8,
  models: ModelSpec[] = MODEL_CATALOG
): ParetoPoint[] {
  const clampedIn = Math.min(1, Math.max(0, inputShare));
  const outShare = 1 - clampedIn;

  const points: ParetoPoint[] = models.map((m) => ({
    id: m.id,
    name: m.name,
    providerLabel: m.providerLabel,
    qualityTier: m.qualityTier,
    blendedCostPer1M: Number(
      (m.inputPer1M * clampedIn + m.outputPer1M * outShare).toFixed(4)
    ),
    intelligenceScore: m.intelligenceScore,
    isParetoOptimal: true,
  }));

  for (const candidate of points) {
    const isDominated = points.some(
      (other) =>
        other.id !== candidate.id &&
        other.blendedCostPer1M <= candidate.blendedCostPer1M &&
        other.intelligenceScore >= candidate.intelligenceScore &&
        (other.blendedCostPer1M < candidate.blendedCostPer1M ||
          other.intelligenceScore > candidate.intelligenceScore)
    );
    candidate.isParetoOptimal = !isDominated;
  }

  return points.sort((a, b) => a.blendedCostPer1M - b.blendedCostPer1M);
}
