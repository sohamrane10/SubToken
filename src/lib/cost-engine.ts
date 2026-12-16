import { MODEL_CATALOG, getModelById } from "@/data/models";
import { formatMoney } from "@/lib/format";
import type {
  LineCostBreakdown,
  ModelOptionSummary,
  ModelSpec,
  PortfolioCostReport,
  QualityRequirement,
  ScenarioSummary,
  TaskType,
  WorkloadLineInput,
} from "@/types/workload";

export const METERLINE_COMMITTED_DISCOUNT = 0.2;
const MINUTES_PER_MONTH = 30 * 24 * 60; // 43,200 minutes

/**
 * Default assumed share of requests eligible for routing to a fast/small model
 * when the primary target model is Tier 1 (frontier) or Tier 2 (workhorse).
 */
export const ROUTING_SPLIT_BY_TASK: Record<
  TaskType,
  { splitPct: number; rationale: string }
> = {
  chat: {
    splitPct: 40,
    rationale:
      "Assumed 40% default split for routine greetings/FAQ lookups routed to a small model (configurable per workload).",
  },
  rag_qa: {
    splitPct: 30,
    rationale:
      "Assumed 30% default split for single-fact lookups with clear retrieved context (configurable per workload).",
  },
  code_generation: {
    splitPct: 25,
    rationale:
      "Assumed 25% default split for boilerplate, docstrings, or formatting edits (configurable per workload).",
  },
  agentic_multi_step: {
    splitPct: 20,
    rationale:
      "Assumed 20% default split for lightweight intent-routing or output-formatting steps (configurable per workload).",
  },
  classification_extraction: {
    splitPct: 0,
    rationale:
      "Uniform classification/extraction complexity is handled directly by full model downgrade without a split router.",
  },
  summarisation: {
    splitPct: 0,
    rationale:
      "Uniform summarization complexity is handled directly by full model downgrade without a split router.",
  },
};

export interface CostCalculationOptions {
  includeMeterlineDiscount?: boolean;
  catalogModels?: ModelSpec[];
}

export function calculateMonthlyTokenCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  if (requestsPerMonth <= 0) return 0;
  const inputM = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputM = (requestsPerMonth * avgOutputTokens) / 1_000_000;
  return inputM * model.inputPer1M + outputM * model.outputPer1M;
}

export function isModelEligible(
  model: ModelSpec,
  taskType: TaskType,
  qualityRequirement: QualityRequirement
): boolean {
  if (qualityRequirement === "must_stay_frontier") {
    return model.qualityTier === "frontier";
  }
  if (qualityRequirement === "good_enough") {
    return model.qualityTier === "frontier" || model.qualityTier === "workhorse";
  }
  // cheapest_that_works respects task-specific capability floors
  return model.supportedTasks.includes(taskType);
}

interface Cohort {
  role: "Primary" | "Routed";
  model: ModelSpec;
  requests: number;
  uncachedCost: number;
}

interface CohortCachingResult {
  costAfterCaching: number;
  savings: number;
  applied: boolean;
  note: string;
}

/**
 * Evaluates prompt caching on a single model cohort using its real cache write/read rates,
 * hard minimum prefix token threshold, and TTL window hit-rate amortization.
 */
function evaluateCohortCaching(
  cohort: Cohort,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixShare: number
): CohortCachingResult {
  const { model, requests, uncachedCost } = cohort;

  if (requests <= 1 || repeatedPrefixShare <= 0 || avgInputTokens <= 0) {
    return {
      costAfterCaching: uncachedCost,
      savings: 0,
      applied: false,
      note: "No repeated prefix share specified.",
    };
  }

  if (!model.caching.supported) {
    return {
      costAfterCaching: uncachedCost,
      savings: 0,
      applied: false,
      note: `${model.name} does not offer prompt caching on standard endpoints.`,
    };
  }

  const clampedShare = Math.min(100, Math.max(0, repeatedPrefixShare)) / 100;
  const prefixTokens = avgInputTokens * clampedShare;

  if (prefixTokens < model.caching.minTokens) {
    return {
      costAfterCaching: uncachedCost,
      savings: 0,
      applied: false,
      note: `Repeated prefix (~${Math.round(prefixTokens)} tokens) is below ${model.name}'s ${model.caching.minTokens}-token hard cache minimum ($0 saved).`,
    };
  }

  const dynamicInputTokens = avgInputTokens - prefixTokens;
  const prefixM = (requests * prefixTokens) / 1_000_000;
  const dynamicInputM = (requests * dynamicInputTokens) / 1_000_000;
  const outputM = (requests * avgOutputTokens) / 1_000_000;

  const ttlWindowsPerMonth =
    model.caching.ttlMinutes > 0
      ? MINUTES_PER_MONTH / model.caching.ttlMinutes
      : 1;
  const writeFraction = Math.min(1, ttlWindowsPerMonth / Math.max(1, requests));
  const readFraction = 1 - writeFraction;

  const cachedPrefixCost =
    prefixM *
    (writeFraction * model.caching.writePer1M +
      readFraction * model.caching.readPer1M);

  const costWithCaching =
    cachedPrefixCost +
    dynamicInputM * model.inputPer1M +
    outputM * model.outputPer1M;

  if (costWithCaching >= uncachedCost) {
    return {
      costAfterCaching: uncachedCost,
      savings: 0,
      applied: false,
      note: `Request frequency is too sparse for ${model.name}'s ${model.caching.ttlMinutes}-minute cache TTL write surcharge ($0 saved).`,
    };
  }

  const savings = uncachedCost - costWithCaching;
  return {
    costAfterCaching: costWithCaching,
    savings,
    applied: true,
    note: `Caches ~${Math.round(prefixTokens)} prefix tokens on ${model.name} (${Math.round(readFraction * 100)}% hit rate, min ${model.caching.minTokens} tokens, saving ${formatMoney(savings)}/mo).`,
  };
}

/**
 * Applies asynchronous Batch API discount to batchEligibleShare of a cohort,
 * respecting whether the provider allows stacking batch + prompt caching.
 */
function evaluateCohortBatch(
  cohort: Cohort,
  costAfterCaching: number,
  batchEligibleShare: number
): number {
  const batchFraction = Math.min(100, Math.max(0, batchEligibleShare)) / 100;
  if (batchFraction <= 0 || cohort.model.batchDiscount <= 0) {
    return costAfterCaching;
  }

  const discount = cohort.model.batchDiscount;

  if (cohort.model.caching.stacksWithBatch) {
    return costAfterCaching * (1 - batchFraction * discount);
  }

  const syncCost = costAfterCaching * (1 - batchFraction);
  const batchCost = cohort.uncachedCost * batchFraction * (1 - discount);
  const combined = syncCost + batchCost;

  return Math.min(costAfterCaching, combined);
}

export function calculateLineBreakdown(
  line: WorkloadLineInput,
  options: CostCalculationOptions = {}
): LineCostBreakdown {
  const meterlineEnabled = options.includeMeterlineDiscount ?? true;
  const catalog =
    options.catalogModels && options.catalogModels.length > 0
      ? options.catalogModels
      : MODEL_CATALOG;
  const currentModel =
    catalog.find((m) => m.id === line.modelId) ?? getModelById(line.modelId);
  if (!currentModel) {
    throw new Error(`Unknown modelId: ${line.modelId}`);
  }

  const currentMonthlyCost = calculateMonthlyTokenCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  // 1. Eligible models ranked by baseline monthly cost
  const eligibleCandidates = catalog.filter((m) =>
    isModelEligible(m, line.taskType, line.qualityRequirement)
  )
    .map((model) => ({
      model,
      monthlyCost: calculateMonthlyTokenCost(
        model,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens
      ),
    }))
    .sort((a, b) => a.monthlyCost - b.monthlyCost);

  const cheapestEligible = eligibleCandidates[0];
  let recommendedModel = currentModel;
  let afterDowngradeCost = currentMonthlyCost;

  if (cheapestEligible && cheapestEligible.monthlyCost < currentMonthlyCost - 1e-6) {
    recommendedModel = cheapestEligible.model;
    afterDowngradeCost = cheapestEligible.monthlyCost;
  }

  const downgradeSavings = Math.max(0, currentMonthlyCost - afterDowngradeCost);

  const topThreeOptions: ModelOptionSummary[] = eligibleCandidates
    .slice(0, 3)
    .map((entry) => ({
      model: entry.model,
      monthlyCost: entry.monthlyCost,
      savingsVsCurrent: Math.max(0, currentMonthlyCost - entry.monthlyCost),
      tradeoff: entry.model.tradeoffNote,
    }));

  // 2. Smart Routing (blocked when must_stay_frontier; skipped if already small tier)
  const routingConfig = ROUTING_SPLIT_BY_TASK[line.taskType];
  const mustStayFrontier = line.qualityRequirement === "must_stay_frontier";
  const requestedSplitPct = mustStayFrontier
    ? 0
    : line.routingSplitPct !== undefined
      ? Math.min(100, Math.max(0, line.routingSplitPct))
      : routingConfig.splitPct;
  const isCustomSplit = !mustStayFrontier && line.routingSplitPct !== undefined;

  let cohorts: Cohort[] = [
    {
      role: "Primary",
      model: recommendedModel,
      requests: line.requestsPerMonth,
      uncachedCost: afterDowngradeCost,
    },
  ];
  let afterRoutingCost = afterDowngradeCost;
  let routingAssumedSplitPct = 0;
  let routingTargetModelName: string | null = null;
  let routingRationale = routingConfig.rationale;

  if (
    !mustStayFrontier &&
    recommendedModel.qualityTier !== "small" &&
    requestedSplitPct > 0 &&
    line.requestsPerMonth > 0
  ) {
    const smallCandidates = catalog.filter(
      (m) => m.qualityTier === "small" && m.supportedTasks.includes(line.taskType)
    )
      .map((model) => ({
        model,
        fullCost: calculateMonthlyTokenCost(
          model,
          line.requestsPerMonth,
          line.avgInputTokens,
          line.avgOutputTokens
        ),
      }))
      .sort((a, b) => a.fullCost - b.fullCost);

    const bestSmall = smallCandidates[0];
    if (bestSmall && bestSmall.fullCost < afterDowngradeCost - 1e-6) {
      const splitRatio = requestedSplitPct / 100;
      const routedReqs = line.requestsPerMonth * splitRatio;
      const primaryReqs = line.requestsPerMonth - routedReqs;

      const primaryCost = calculateMonthlyTokenCost(
        recommendedModel,
        primaryReqs,
        line.avgInputTokens,
        line.avgOutputTokens
      );
      const routedCost = calculateMonthlyTokenCost(
        bestSmall.model,
        routedReqs,
        line.avgInputTokens,
        line.avgOutputTokens
      );

      cohorts = [
        {
          role: "Primary",
          model: recommendedModel,
          requests: primaryReqs,
          uncachedCost: primaryCost,
        },
        {
          role: "Routed",
          model: bestSmall.model,
          requests: routedReqs,
          uncachedCost: routedCost,
        },
      ];
      afterRoutingCost = primaryCost + routedCost;
      routingAssumedSplitPct = requestedSplitPct;
      routingTargetModelName = bestSmall.model.name;
      routingRationale = isCustomSplit
        ? `User-configured assumption: routes ${requestedSplitPct}% of easier queries to ${bestSmall.model.name} and keeps ${100 - requestedSplitPct}% on ${recommendedModel.name}.`
        : `Default assumption (unmeasured): routes ${requestedSplitPct}% of routine queries to ${bestSmall.model.name}. Adjust Routing % if your simple-query share differs.`;
    }
  } else if (mustStayFrontier) {
    routingRationale =
      "Routing disabled because quality requirement is 'must stay frontier' (small-tier routing not allowed).";
  } else if (recommendedModel.qualityTier === "small") {
    routingRationale = `Already on ${recommendedModel.qualityTier} tier (${recommendedModel.name}); no secondary routing split applied to avoid double-counting.`;
  } else if (requestedSplitPct === 0) {
    routingRationale = "Routing disabled (0% split configured).";
  }

  const routingSavings = Math.max(0, afterDowngradeCost - afterRoutingCost);

  // 3. Prompt Caching across active cohorts (honest per-cohort note so note never contradicts $)
  const cachingResults = cohorts.map((cohort) => ({
    cohort,
    result: evaluateCohortCaching(
      cohort,
      line.avgInputTokens,
      line.avgOutputTokens,
      line.repeatedPrefixShare
    ),
  }));

  const afterCachingCost = cachingResults.reduce(
    (sum, item) => sum + item.result.costAfterCaching,
    0
  );
  const cachingSavings = Math.max(0, afterRoutingCost - afterCachingCost);

  const cachingNote =
    cachingResults.length === 1
      ? cachingResults[0].result.note
      : cachingResults
          .map(
            (item) =>
              `${item.cohort.role} (${item.cohort.model.name}): ${item.result.note}`
          )
          .join(" ");

  // 4. Batch API Pricing on the residual post-caching cost
  const afterBatchCost = cachingResults.reduce(
    (sum, item) =>
      sum +
      evaluateCohortBatch(
        item.cohort,
        item.result.costAfterCaching,
        line.batchEligibleShare
      ),
    0
  );
  const batchSavings = Math.max(0, afterCachingCost - afterBatchCost);

  // 5. Optional Meterline Committed Capacity (flat 20% off post-optimization residual list spend)
  const afterMeterlineCost = meterlineEnabled
    ? afterBatchCost * (1 - METERLINE_COMMITTED_DISCOUNT)
    : afterBatchCost;
  const meterlineSavings = Math.max(0, afterBatchCost - afterMeterlineCost);

  const diyOptimizedMonthlyCost = afterBatchCost;
  const totalOptimizedMonthlyCost = afterMeterlineCost;
  const totalMonthlySavings = Math.max(
    0,
    currentMonthlyCost - totalOptimizedMonthlyCost
  );

  // Model quality validation disclosure when tier changes
  const qualityValidationNote =
    recommendedModel.id !== currentModel.id &&
    recommendedModel.qualityTier !== currentModel.qualityTier
      ? `Cross-tier switch (${currentModel.qualityTier} → ${recommendedModel.qualityTier}): ${recommendedModel.benchmarkNote}. Validate quality on 50–100 real prompts (use Spot-Check below) before production cutover.`
      : recommendedModel.id !== currentModel.id
        ? `Same-tier switch (${recommendedModel.benchmarkNote}). Spot-check formatting and edge cases before switching.`
        : null;

  // Build crisp 1-sentence reason
  const changeParts: string[] = [];
  if (downgradeSavings > 0.01) {
    changeParts.push(
      `switching from ${currentModel.name} to ${recommendedModel.name} (${recommendedModel.qualityTier} tier)`
    );
  }
  if (routingSavings > 0.01 && routingTargetModelName) {
    changeParts.push(
      `assuming ${routingAssumedSplitPct}% routing to ${routingTargetModelName}`
    );
  }
  if (cachingSavings > 0.01) {
    changeParts.push(`caching ${line.repeatedPrefixShare}% repeated prefix`);
  }
  if (batchSavings > 0.01) {
    changeParts.push(`batching ${line.batchEligibleShare}% async traffic`);
  }

  const meterlineSuffix = meterlineEnabled
    ? ", plus optional Meterline 20% committed-capacity estimate."
    : ".";

  const reason =
    changeParts.length > 0
      ? `Estimated savings via ${changeParts.join(", ")}${meterlineSuffix}`
      : meterlineEnabled
        ? `${currentModel.name} is already cost-optimal for your quality tier; optional Meterline 20% discount reduces remaining spend.`
        : `${currentModel.name} is already cost-optimal for your quality tier under current settings.`;

  return {
    lineId: line.id,
    label: line.label,
    currentModel,
    recommendedModel,
    currentMonthlyCost,
    afterDowngradeCost,
    afterRoutingCost,
    afterCachingCost,
    afterBatchCost,
    afterMeterlineCost,
    meterlineEnabled,
    levers: {
      downgradeSavings,
      routingSavings,
      cachingSavings,
      batchSavings,
      meterlineSavings,
    },
    diyOptimizedMonthlyCost,
    totalOptimizedMonthlyCost,
    totalMonthlySavings,
    routingAssumedSplitPct,
    routingTargetModelName,
    routingRationale,
    cachingNote,
    qualityValidationNote,
    reason,
    topThreeOptions,
  };
}

function buildScenarioSummary(
  name: ScenarioSummary["name"],
  description: string,
  lines: WorkloadLineInput[],
  includeMeterline: boolean,
  catalogModels?: ModelSpec[]
): ScenarioSummary {
  const breakdowns = lines.map((line) =>
    calculateLineBreakdown(line, {
      includeMeterlineDiscount: includeMeterline,
      catalogModels,
    })
  );
  const current = breakdowns.reduce((s, b) => s + b.currentMonthlyCost, 0);
  const optimized = breakdowns.reduce(
    (s, b) => s + b.totalOptimizedMonthlyCost,
    0
  );
  const monthlySavings = Math.max(0, current - optimized);
  const pctSaved = current > 0 ? Math.round((monthlySavings / current) * 100) : 0;

  return {
    name,
    description,
    optimizedMonthlyCost: optimized,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    pctSaved,
  };
}

export function calculatePortfolioReport(
  lines: WorkloadLineInput[],
  options: CostCalculationOptions = {}
): PortfolioCostReport {
  const includeMeterlineDiscount = options.includeMeterlineDiscount ?? true;
  const catalogModels = options.catalogModels;
  const breakdowns = lines.map((line) =>
    calculateLineBreakdown(line, { includeMeterlineDiscount, catalogModels })
  );

  const currentMonthlyCost = breakdowns.reduce(
    (s, b) => s + b.currentMonthlyCost,
    0
  );
  const diyOptimizedMonthlyCost = breakdowns.reduce(
    (s, b) => s + b.diyOptimizedMonthlyCost,
    0
  );
  const optimizedMonthlyCost = breakdowns.reduce(
    (s, b) => s + b.totalOptimizedMonthlyCost,
    0
  );

  const downgradeSavings = breakdowns.reduce(
    (s, b) => s + b.levers.downgradeSavings,
    0
  );
  const routingSavings = breakdowns.reduce(
    (s, b) => s + b.levers.routingSavings,
    0
  );
  const cachingSavings = breakdowns.reduce(
    (s, b) => s + b.levers.cachingSavings,
    0
  );
  const batchSavings = breakdowns.reduce(
    (s, b) => s + b.levers.batchSavings,
    0
  );
  const meterlineSavings = breakdowns.reduce(
    (s, b) => s + b.levers.meterlineSavings,
    0
  );

  const monthlySavingsDiy = Math.max(
    0,
    currentMonthlyCost - diyOptimizedMonthlyCost
  );
  const monthlySavingsTotal = Math.max(
    0,
    currentMonthlyCost - optimizedMonthlyCost
  );
  const annualSavingsTotal = monthlySavingsTotal * 12;

  // 3-scenario sensitivity bands
  const conservativeLines = lines.map((l) => ({
    ...l,
    routingSplitPct: 0,
    repeatedPrefixShare: Math.round(l.repeatedPrefixShare * 0.5),
    batchEligibleShare: Math.round(l.batchEligibleShare * 0.5),
  }));
  const aggressiveLines = lines.map((l) => {
    if (l.qualityRequirement === "must_stay_frontier") {
      return { ...l, routingSplitPct: 0 };
    }
    const baseSplit =
      l.routingSplitPct !== undefined
        ? l.routingSplitPct
        : ROUTING_SPLIT_BY_TASK[l.taskType].splitPct;
    const maxAggressiveSplit =
      ROUTING_SPLIT_BY_TASK[l.taskType].splitPct > 0
        ? Math.min(70, Math.max(baseSplit, baseSplit + 15))
        : 0;
    return {
      ...l,
      routingSplitPct: maxAggressiveSplit,
    };
  });

  const conservative = buildScenarioSummary(
    "Conservative",
    "0% routing, 50% cache/batch realization, no Meterline discount",
    conservativeLines,
    false,
    catalogModels
  );
  const expected: ScenarioSummary = {
    name: "Expected",
    description: includeMeterlineDiscount
      ? "Your exact settings + Meterline 20% committed discount"
      : "Your exact DIY settings (Meterline discount excluded)",
    optimizedMonthlyCost,
    monthlySavings: monthlySavingsTotal,
    annualSavings: annualSavingsTotal,
    pctSaved:
      currentMonthlyCost > 0
        ? Math.round((monthlySavingsTotal / currentMonthlyCost) * 100)
        : 0,
  };
  const aggressive = buildScenarioSummary(
    "Aggressive",
    "Higher easy-query routing (up to 70%) + Meterline 20% discount",
    aggressiveLines,
    true,
    catalogModels
  );

  let tierSignal: PortfolioCostReport["tierSignal"] = "moderate_savings";
  if (monthlySavingsTotal >= 1000) {
    tierSignal = "high_savings";
  } else if (monthlySavingsTotal < 50) {
    tierSignal = "already_lean";
  }

  return {
    lines: breakdowns,
    includeMeterlineDiscount,
    totals: {
      currentMonthlyCost,
      diyOptimizedMonthlyCost,
      optimizedMonthlyCost,
      monthlySavingsDiy,
      monthlySavingsTotal,
      annualSavingsTotal,
      levers: {
        downgradeSavings,
        routingSavings,
        cachingSavings,
        batchSavings,
        meterlineSavings,
      },
    },
    scenarios: {
      conservative,
      expected,
      aggressive,
    },
    tierSignal,
  };
}
