import { z } from "zod";

export const ProviderIdSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
  "together",
]);

export const TaskTypeSchema = z.enum([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
]);

export const QualityRequirementSchema = z.enum([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]);

export const WorkloadLineInputSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(120),
  provider: ProviderIdSchema,
  modelId: z.string().min(1).max(120),
  requestsPerMonth: z.number().finite().min(0).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(0).max(2_000_000),
  avgOutputTokens: z.number().finite().min(0).max(500_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixShare: z.number().finite().min(0).max(100),
  batchEligibleShare: z.number().finite().min(0).max(100),
  routingSplitPct: z.number().finite().min(0).max(100).optional(),
});

export const WorkloadPortfolioSchema = z
  .array(WorkloadLineInputSchema)
  .min(1, "At least one workload line is required")
  .max(10, "Maximum 10 workload lines supported per analysis");
