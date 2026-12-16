import { z } from "zod";
import { getModelById } from "@/data/models";

export const SPOT_CHECK_CONFIG = {
  maxPromptChars: 600,
  maxOutputTokens: 220,
  maxRequestsPerIpPerHour: 3,
  worstCaseCostUsd: 0.02,
  timeoutMs: 10_000,
} as const;

export const SpotCheckRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(5, "Enter a prompt of at least 5 characters.")
    .max(
      SPOT_CHECK_CONFIG.maxPromptChars,
      `Prompt must be ${SPOT_CHECK_CONFIG.maxPromptChars} characters or fewer.`
    ),
  currentModelId: z
    .string()
    .min(1)
    .refine((id) => Boolean(getModelById(id)), "Unknown currentModelId."),
  recommendedModelId: z
    .string()
    .min(1)
    .refine((id) => Boolean(getModelById(id)), "Unknown recommendedModelId."),
});

export type SpotCheckRequest = z.infer<typeof SpotCheckRequestSchema>;

function tokenizeWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

/** Deterministic Jaccard keyword overlap (%) between current and recommended outputs */
export function computeResponseSimilarityPct(a: string, b: string): number {
  const setA = tokenizeWords(a);
  const setB = tokenizeWords(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return Math.round((intersection / Math.max(1, union)) * 100);
}
