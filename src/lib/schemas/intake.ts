import { z } from "zod";
import { MODEL_CATALOG, getModelById, getModelsByProvider } from "@/data/models";
import { GEMINI_INTAKE_CONFIG } from "@/lib/gemini/config";
import {
  ProviderIdSchema,
  QualityRequirementSchema,
  TaskTypeSchema,
} from "@/lib/schemas/workload";
import type { ProviderId } from "@/types/workload";

export const INFERRED_FIELD_NAMES = [
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchEligibleShare",
] as const;

export type InferredFieldName = (typeof INFERRED_FIELD_NAMES)[number];

export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(5, "Please describe your workload in at least a few words.")
    .max(
      GEMINI_INTAKE_CONFIG.maxInputChars,
      `Description must be ${GEMINI_INTAKE_CONFIG.maxInputChars} characters or fewer.`
    ),
});

export const IntakeExtractedLineSchema = z.object({
  label: z.string().trim().min(1).max(120),
  provider: ProviderIdSchema,
  modelId: z.string().trim().min(1).max(120),
  requestsPerMonth: z.number().finite().min(1).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(1).max(2_000_000),
  avgOutputTokens: z.number().finite().min(1).max(500_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixShare: z.number().finite().min(0).max(100),
  batchEligibleShare: z.number().finite().min(0).max(100),
  inferredFields: z.array(z.enum(INFERRED_FIELD_NAMES)).default([]),
});

export const IntakeResponseSchema = z.object({
  lines: z.array(IntakeExtractedLineSchema).min(1).max(10),
});

export type IntakeExtractedLine = z.infer<typeof IntakeExtractedLineSchema>;

/**
 * JSON Schema passed directly to Gemini structured output.
 * Intentionally omits numeric min/max bounds, array minItems/maxItems, and the
 * 21-model long-string enum to stay within Gemini's constrained-decoding state budget;
 * strict range and catalog validation runs in Zod via parseAndNormalizeIntakeJson.
 */
export const INTAKE_RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    lines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          provider: {
            type: "string",
            enum: [
              "openai",
              "anthropic",
              "google",
              "mistral",
              "deepseek",
              "groq",
              "together",
            ],
          },
          modelId: { type: "string" },
          requestsPerMonth: { type: "number" },
          avgInputTokens: { type: "number" },
          avgOutputTokens: { type: "number" },
          taskType: {
            type: "string",
            enum: [
              "chat",
              "classification_extraction",
              "summarisation",
              "code_generation",
              "rag_qa",
              "agentic_multi_step",
            ],
          },
          qualityRequirement: {
            type: "string",
            enum: ["must_stay_frontier", "good_enough", "cheapest_that_works"],
          },
          repeatedPrefixShare: { type: "number" },
          batchEligibleShare: { type: "number" },
          inferredFields: {
            type: "array",
            items: {
              type: "string",
              enum: [...INFERRED_FIELD_NAMES],
            },
          },
        },
        required: [
          "label",
          "provider",
          "modelId",
          "requestsPerMonth",
          "avgInputTokens",
          "avgOutputTokens",
          "taskType",
          "qualityRequirement",
          "repeatedPrefixShare",
          "batchEligibleShare",
          "inferredFields",
        ],
        additionalProperties: false,
      },
    },
  },
  required: ["lines"],
  additionalProperties: false,
} as const;

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

function resolveValidModelForProvider(
  provider: ProviderId,
  candidateModelId: string
): { modelId: string; wasNormalized: boolean } {
  const exact = getModelById(candidateModelId);
  if (exact && exact.provider === provider) {
    return { modelId: exact.id, wasNormalized: false };
  }
  if (exact) {
    // Model exists under a different provider; keep exact modelId's provider or pick provider default
    return { modelId: exact.id, wasNormalized: true };
  }
  const providerModels = getModelsByProvider(provider);
  const fallback =
    providerModels.find((m) => m.modelClass === "flagship") ??
    providerModels[0] ??
    MODEL_CATALOG[0];
  return { modelId: fallback.id, wasNormalized: true };
}

export type ParseIntakeResult =
  | {
      ok: true;
      lines: Array<IntakeExtractedLine & { id: string }>;
    }
  | {
      ok: false;
      error: string;
    };

export function parseAndNormalizeIntakeJson(rawText: string): ParseIntakeResult {
  if (!rawText || !rawText.trim()) {
    return { ok: false, error: "Model returned an empty response." };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripMarkdownFences(rawText));
  } catch {
    return { ok: false, error: "Model returned malformed JSON." };
  }

  const validated = IntakeResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      ok: false,
      error: "Extracted workload failed schema validation.",
    };
  }

  const normalizedLines = validated.data.lines.map((line, index) => {
    const resolved = resolveValidModelForProvider(line.provider, line.modelId);
    const matchedModel = getModelById(resolved.modelId)!;
    const inferredSet = new Set<InferredFieldName>(line.inferredFields);
    if (resolved.wasNormalized) {
      inferredSet.add("modelId");
    }

    return {
      ...line,
      id: `intake-line-${index + 1}`,
      provider: matchedModel.provider,
      modelId: matchedModel.id,
      requestsPerMonth: Math.round(line.requestsPerMonth),
      avgInputTokens: Math.round(line.avgInputTokens),
      avgOutputTokens: Math.round(line.avgOutputTokens),
      repeatedPrefixShare: Math.round(line.repeatedPrefixShare),
      batchEligibleShare: Math.round(line.batchEligibleShare),
      inferredFields: Array.from(inferredSet),
    };
  });

  return { ok: true, lines: normalizedLines };
}
