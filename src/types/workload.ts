export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq"
  | "together";

export type ModelClass = "flagship" | "mid" | "small";

export type QualityTier = "frontier" | "workhorse" | "small";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic_multi_step";

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

export interface ModelSpec {
  id: string;
  name: string;
  provider: ProviderId;
  providerLabel: string;
  modelClass: ModelClass;
  qualityTier: QualityTier;
  /** Standard input USD per 1M tokens */
  inputPer1M: number;
  /** Standard output USD per 1M tokens */
  outputPer1M: number;
  /** Prompt caching support */
  caching: {
    supported: boolean;
    /** Cache write USD per 1M tokens (equals inputPer1M if no write surcharge) */
    writePer1M: number;
    /** Cache read USD per 1M tokens */
    readPer1M: number;
    /** Minimum prefix length in tokens to trigger caching */
    minTokens: number;
    /** Assumed cache refreshes per month per workload (used for write cost amortization) */
    ttlMinutes: number;
    /** Whether batch API discount stacks with prompt caching */
    stacksWithBatch: boolean;
  };
  /** Asynchronous batch API discount (e.g., 0.5 = 50% off) */
  batchDiscount: number;
  /** Tasks for which this model meets the minimum reliability floor under cheapest_that_works */
  supportedTasks: TaskType[];
  /** Concise trade-off note for top-3 comparison table */
  tradeoffNote: string;
  /** Concise benchmark or leaderboard evidence */
  benchmarkNote: string;
  /** Composite capability score (0–100) aligned with Artificial Analysis / tier placements */
  intelligenceScore: number;
  /** Reference URL in PRICING_SOURCES.md */
  pricingUrl: string;
  /** Date official pricing was verified (YYYY-MM-DD) */
  pricingCheckedAt: string;
  /** Whether price is confirmed from official/live source vs catalog estimate */
  rateStatus: "verified" | "estimated";
  /** Optional canonical ID in OpenRouter public pricing feed for automated sync */
  openRouterId?: string;
  /** Optional batch variant ID in OpenRouter public pricing feed */
  openRouterBatchId?: string;
}

export interface WorkloadLineInput {
  id: string;
  label: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** 0 to 100 (% of input tokens that form a repeated prefix) */
  repeatedPrefixShare: number;
  /** 0 to 100 (% of requests that can wait up to 24h) */
  batchEligibleShare: number;
  /** Optional override (0 to 100) for assumed % of easy queries routed to a small model */
  routingSplitPct?: number;
}

export interface ModelOptionSummary {
  model: ModelSpec;
  monthlyCost: number;
  savingsVsCurrent: number;
  tradeoff: string;
}

export interface LineCostBreakdown {
  lineId: string;
  label: string;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  currentMonthlyCost: number;
  /** Cost after Model Downgrade only */
  afterDowngradeCost: number;
  /** Cost after Routing split */
  afterRoutingCost: number;
  /** Cost after Prompt Caching */
  afterCachingCost: number;
  /** Cost after Batch Pricing */
  afterBatchCost: number;
  /** Final cost after optional Meterline 20% committed capacity discount */
  afterMeterlineCost: number;
  meterlineEnabled: boolean;
  levers: {
    downgradeSavings: number;
    routingSavings: number;
    cachingSavings: number;
    batchSavings: number;
    meterlineSavings: number;
  };
  /** DIY optimized spend (before Meterline 20%) */
  diyOptimizedMonthlyCost: number;
  /** Total optimized spend (after optional Meterline 20%) */
  totalOptimizedMonthlyCost: number;
  totalMonthlySavings: number;
  routingAssumedSplitPct: number;
  routingTargetModelName: string | null;
  routingRationale: string;
  cachingNote: string;
  qualityValidationNote: string | null;
  reason: string;
  topThreeOptions: ModelOptionSummary[];
}

export interface ScenarioSummary {
  name: "Conservative" | "Expected" | "Aggressive";
  description: string;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  pctSaved: number;
}

export interface PortfolioCostReport {
  lines: LineCostBreakdown[];
  includeMeterlineDiscount: boolean;
  totals: {
    currentMonthlyCost: number;
    diyOptimizedMonthlyCost: number;
    optimizedMonthlyCost: number;
    monthlySavingsDiy: number;
    monthlySavingsTotal: number;
    annualSavingsTotal: number;
    levers: {
      downgradeSavings: number;
      routingSavings: number;
      cachingSavings: number;
      batchSavings: number;
      meterlineSavings: number;
    };
  };
  scenarios: {
    conservative: ScenarioSummary;
    expected: ScenarioSummary;
    aggressive: ScenarioSummary;
  };
  tierSignal: "high_savings" | "moderate_savings" | "already_lean";
}
