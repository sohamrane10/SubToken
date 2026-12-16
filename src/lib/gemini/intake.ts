import { GoogleGenAI } from "@google/genai";
import { MODEL_CATALOG } from "@/data/models";
import { GEMINI_INTAKE_CONFIG } from "@/lib/gemini/config";
import {
  INTAKE_RESPONSE_JSON_SCHEMA,
  type IntakeExtractedLine,
  parseAndNormalizeIntakeJson,
} from "@/lib/schemas/intake";

const MODEL_DIRECTORY_SUMMARY = MODEL_CATALOG.map(
  (m) => `${m.provider}:${m.id} (${m.name}, ${m.modelClass})`
).join("\n");

export const INTAKE_SYSTEM_PROMPT = `You extract structured LLM API workload lines from a user's plain-English description.
Return ONLY valid JSON matching the schema. Never calculate prices or savings.

Available provider:modelId options:
${MODEL_DIRECTORY_SUMMARY}

Mapping & inference rules:
1. Split distinct workflows into separate workload lines (e.g., support chat + nightly ticket tagging = 2 lines).
2. Map vague model mentions to the closest current model in the catalog:
   - "GPT-4" / "GPT-4o" / "frontier OpenAI" -> openai:gpt-6.2-sol (or openai:gpt-6.3-astra if explicitly flagship/Opus-class)
   - "GPT-4o-mini" / "mini" / "cheap OpenAI" -> openai:gpt-6-luna
   - "Claude Sonnet" -> anthropic:claude-sonnet-5-5; "Claude Opus" -> anthropic:claude-opus-5-5; "Claude Haiku" -> anthropic:claude-haiku-5-5
   - "Gemini Pro" -> google:gemini-4-carbon; "Gemini Flash" -> google:gemini-4-hydrogen; "Flash-Lite" -> google:gemini-3.5-flash-lite
   - "Llama 70B" -> together:meta-llama/Llama-3.3-70B-Instruct-Turbo; "Llama 8B" -> together:meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo
3. Whenever the user omits a number or setting, estimate conservatively and include that field's exact name in "inferredFields":
   - Chat/support with "long system prompt": avgInputTokens ~2000-3000, avgOutputTokens ~400, repeatedPrefixShare ~60, batchEligibleShare ~0.
   - Nightly classification/tagging: avgInputTokens ~500, avgOutputTokens ~50, repeatedPrefixShare ~30, batchEligibleShare ~100, qualityRequirement "cheapest_that_works".
   - If quality requirement isn't specified: default to "good_enough" for chat/RAG/code/agentic, and "cheapest_that_works" for classification/summarisation.
   - Always list EVERY estimated field in "inferredFields" so the user can review it before calculating costs.`;

export interface GeminiIntakeClient {
  extractJson: (
    description: string,
    signal: AbortSignal
  ) => Promise<string | { text: string; inputTokens?: number; outputTokens?: number }>;
}

function createDefaultGeminiClient(): GeminiIntakeClient | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const ai = new GoogleGenAI({ apiKey });

  return {
    async extractJson(description: string, signal: AbortSignal) {
      const response = await ai.models.generateContent({
        model: GEMINI_INTAKE_CONFIG.defaultModel,
        contents: description,
        config: {
          systemInstruction: INTAKE_SYSTEM_PROMPT,
          temperature: 0.1,
          maxOutputTokens: GEMINI_INTAKE_CONFIG.maxOutputTokens,
          responseMimeType: "application/json",
          responseJsonSchema: INTAKE_RESPONSE_JSON_SCHEMA,
          abortSignal: signal,
        },
      });
      return {
        text: response.text ?? "",
        inputTokens: response.usageMetadata?.promptTokenCount,
        outputTokens: response.usageMetadata?.candidatesTokenCount,
      };
    },
  };
}

export type ExtractWorkloadOutcome =
  | {
      ok: true;
      fallback: false;
      lines: Array<IntakeExtractedLine & { id: string }>;
      actualCostUsd?: number;
    }
  | {
      ok: false;
      fallback: true;
      reason: string;
      actualCostUsd?: number;
    };

export async function extractWorkloadFromPlainEnglish(
  description: string,
  clientOverride?: GeminiIntakeClient | null,
  timeoutMs: number = GEMINI_INTAKE_CONFIG.timeoutMs
): Promise<ExtractWorkloadOutcome> {
  const client =
    clientOverride !== undefined ? clientOverride : createDefaultGeminiClient();

  if (!client) {
    return {
      ok: false,
      fallback: true,
      reason:
        "AI intake is currently turned off (no Gemini API key configured). Fill in your workload manually below.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const rawResult = await client.extractJson(description, controller.signal);
    const rawText = typeof rawResult === "string" ? rawResult : rawResult.text;
    const inTok = typeof rawResult === "string" ? 0 : (rawResult.inputTokens ?? 0);
    const outTok = typeof rawResult === "string" ? 0 : (rawResult.outputTokens ?? 0);
    // Gemini 3.5 Flash-Lite rates: $0.30/1M in, $2.50/1M out
    const actualCostUsd =
      inTok > 0 || outTok > 0
        ? (inTok * 0.3 + outTok * 2.5) / 1_000_000
        : undefined;

    const parsed = parseAndNormalizeIntakeJson(rawText);

    if (!parsed.ok) {
      return {
        ok: false,
        fallback: true,
        reason: `${parsed.error} Switched to manual workload entry.`,
        actualCostUsd,
      };
    }

    return {
      ok: true,
      fallback: false,
      lines: parsed.lines,
      actualCostUsd,
    };
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" || err.message.toLowerCase().includes("abort"));

    return {
      ok: false,
      fallback: true,
      reason: isAbort
        ? "AI intake timed out. Please enter or edit your workload manually below."
        : "AI intake encountered an error. Please use the manual form below.",
    };
  } finally {
    clearTimeout(timer);
  }
}
