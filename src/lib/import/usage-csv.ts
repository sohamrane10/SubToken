import { getModelById } from "@/data/models";
import type { InferredFieldName } from "@/lib/schemas/intake";
import type { ProviderId, TaskType, WorkloadLineInput } from "@/types/workload";

export const SAMPLE_USAGE_CSV = `date,model,requests,input_tokens,output_tokens,cache_read_tokens
2026-12-01,gpt-4o,18000,45000000,7200000,12000000
2026-12-02,gpt-4o,22000,55000000,8800000,15000000
2026-12-01,claude-3-5-sonnet,12000,36000000,6000000,0
2026-12-02,gpt-4o-mini,95000,47500000,4750000,0`;

interface CatalogMapping {
  provider: ProviderId;
  modelId: string;
  defaultTask: TaskType;
}

function mapRawModelName(rawModel: string): CatalogMapping {
  const normalized = rawModel.trim().toLowerCase();
  const exact = getModelById(normalized);
  if (exact) {
    return {
      provider: exact.provider,
      modelId: exact.id,
      defaultTask: "chat",
    };
  }

  if (normalized.includes("gpt-6.3") || normalized.includes("astra") || normalized === "gpt-4" || normalized.includes("gpt-4-turbo") || normalized.includes("o1") || normalized.includes("o3")) {
    return { provider: "openai", modelId: "gpt-6.3-astra", defaultTask: "rag_qa" };
  }
  if (normalized.includes("mini") || normalized.includes("luna") || normalized.includes("3.5-turbo")) {
    return { provider: "openai", modelId: "gpt-6-luna", defaultTask: "classification_extraction" };
  }
  if (normalized.includes("gpt") || normalized.includes("sol")) {
    return { provider: "openai", modelId: "gpt-6.2-sol", defaultTask: "chat" };
  }

  if (normalized.includes("opus")) {
    return { provider: "anthropic", modelId: "claude-opus-5-5", defaultTask: "agentic_multi_step" };
  }
  if (normalized.includes("haiku")) {
    return { provider: "anthropic", modelId: "claude-haiku-5-5", defaultTask: "classification_extraction" };
  }
  if (normalized.includes("claude") || normalized.includes("sonnet")) {
    return { provider: "anthropic", modelId: "claude-sonnet-5-5", defaultTask: "code_generation" };
  }

  if (normalized.includes("flash-lite") || normalized.includes("flash_lite")) {
    return { provider: "google", modelId: "gemini-3.5-flash-lite", defaultTask: "classification_extraction" };
  }
  if (normalized.includes("flash") || normalized.includes("hydrogen")) {
    return { provider: "google", modelId: "gemini-4-hydrogen", defaultTask: "chat" };
  }
  if (normalized.includes("gemini") || normalized.includes("carbon")) {
    return { provider: "google", modelId: "gemini-4-carbon", defaultTask: "rag_qa" };
  }

  if (normalized.includes("ministral")) {
    return { provider: "mistral", modelId: "ministral-3-3b", defaultTask: "classification_extraction" };
  }
  if (normalized.includes("mistral-small")) {
    return { provider: "mistral", modelId: "mistral-small-4", defaultTask: "chat" };
  }
  if (normalized.includes("mistral")) {
    return { provider: "mistral", modelId: "mistral-large-4", defaultTask: "rag_qa" };
  }

  if (normalized.includes("deepseek") && normalized.includes("flash")) {
    return { provider: "deepseek", modelId: "deepseek-flash", defaultTask: "code_generation" };
  }
  if (normalized.includes("deepseek")) {
    return { provider: "deepseek", modelId: "deepseek-v4-pro", defaultTask: "code_generation" };
  }

  if (normalized.includes("llama") && normalized.includes("8b")) {
    return { provider: "together", modelId: "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo", defaultTask: "classification_extraction" };
  }
  if (normalized.includes("llama") && normalized.includes("70b")) {
    return { provider: "together", modelId: "meta-llama/Llama-3.3-70B-Instruct-Turbo", defaultTask: "chat" };
  }
  if (normalized.includes("gpt-oss-20b")) {
    return { provider: "groq", modelId: "openai/gpt-oss-20b", defaultTask: "classification_extraction" };
  }
  if (normalized.includes("gpt-oss-120b")) {
    return { provider: "groq", modelId: "openai/gpt-oss-120b", defaultTask: "chat" };
  }

  return { provider: "openai", modelId: "gpt-6.2-sol", defaultTask: "chat" };
}

function parseCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const candidate of candidates) {
    const idx = headers.indexOf(candidate);
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseNonNegNumber(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[$,\s]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export interface CsvImportResult {
  ok: true;
  lines: WorkloadLineInput[];
  inferredMap: Record<string, InferredFieldName[]>;
  summaryNote: string;
}

export interface CsvImportError {
  ok: false;
  error: string;
}

/**
 * Parses OpenAI, Anthropic, or generic LLM usage CSV exports deterministically.
 * Aggregates rows by model and estimates per-request token averages.
 */
export function parseUsageCsv(
  csvText: string
): CsvImportResult | CsvImportError {
  const rawLines = csvText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length < 2) {
    return {
      ok: false,
      error: "CSV must include a header row and at least one usage row.",
    };
  }

  const headers = parseCsvRow(rawLines[0]).map((h) => h.toLowerCase());

  const modelIdx = findColumnIndex(headers, [
    "model",
    "model_id",
    "model_name",
    "snapshot_id",
  ]);
  const reqIdx = findColumnIndex(headers, [
    "requests",
    "n_requests",
    "request_count",
    "num_requests",
    "requests_per_month",
  ]);
  const inTokIdx = findColumnIndex(headers, [
    "input_tokens",
    "n_context_tokens_total",
    "prompt_tokens",
    "uncached_input_tokens",
    "input_tokens_total",
  ]);
  const outTokIdx = findColumnIndex(headers, [
    "output_tokens",
    "n_generated_tokens_total",
    "completion_tokens",
    "output_tokens_total",
  ]);
  const cacheReadIdx = findColumnIndex(headers, [
    "cache_read_tokens",
    "cache_read_input_tokens",
    "n_cached_context_tokens_total",
    "cached_tokens",
  ]);

  if (modelIdx === -1 || inTokIdx === -1 || outTokIdx === -1) {
    return {
      ok: false,
      error:
        "Missing required CSV columns. Expected model, input_tokens (or n_context_tokens_total), and output_tokens (or n_generated_tokens_total).",
    };
  }

  interface Bucket {
    rawModel: string;
    mapping: CatalogMapping;
    requests: number;
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens: number;
    inferredRequests: boolean;
  }

  const buckets = new Map<string, Bucket>();

  for (let r = 1; r < rawLines.length; r++) {
    const cols = parseCsvRow(rawLines[r]);
    const rawModel = cols[modelIdx] ?? "";
    if (!rawModel) continue;

    const inputTokens = parseNonNegNumber(cols[inTokIdx]);
    const outputTokens = parseNonNegNumber(cols[outTokIdx]);
    const cacheReadTokens =
      cacheReadIdx !== -1 ? parseNonNegNumber(cols[cacheReadIdx]) : 0;
    const rawReqs = reqIdx !== -1 ? parseNonNegNumber(cols[reqIdx]) : 0;

    if (inputTokens === 0 && outputTokens === 0 && rawReqs === 0) continue;

    const mapping = mapRawModelName(rawModel);
    const key = `${mapping.provider}:${mapping.modelId}:${rawModel.toLowerCase()}`;
    const existing = buckets.get(key);

    const effectiveReqs =
      rawReqs > 0 ? rawReqs : Math.max(1, Math.round(inputTokens / 1500));

    if (existing) {
      existing.requests += effectiveReqs;
      existing.inputTokens += inputTokens + cacheReadTokens;
      existing.outputTokens += outputTokens;
      existing.cacheReadTokens += cacheReadTokens;
      existing.inferredRequests = existing.inferredRequests || rawReqs === 0;
    } else {
      buckets.set(key, {
        rawModel,
        mapping,
        requests: effectiveReqs,
        inputTokens: inputTokens + cacheReadTokens,
        outputTokens,
        cacheReadTokens,
        inferredRequests: rawReqs === 0,
      });
    }
  }

  if (buckets.size === 0) {
    return {
      ok: false,
      error: "No valid model usage rows were found in the CSV.",
    };
  }

  const lines: WorkloadLineInput[] = [];
  const inferredMap: Record<string, InferredFieldName[]> = {};

  let idx = 0;
  for (const bucket of Array.from(buckets.values()).slice(0, 10)) {
    idx += 1;
    const id = `csv-line-${idx}`;
    const avgInputTokens = Math.max(
      1,
      Math.round(bucket.inputTokens / Math.max(1, bucket.requests))
    );
    const avgOutputTokens = Math.max(
      1,
      Math.round(bucket.outputTokens / Math.max(1, bucket.requests))
    );

    const hasExplicitCache = cacheReadIdx !== -1 && bucket.inputTokens > 0;
    const repeatedPrefixShare = hasExplicitCache
      ? Math.min(95, Math.round((bucket.cacheReadTokens / bucket.inputTokens) * 100))
      : 30;

    const catalogModel = getModelById(bucket.mapping.modelId)!;
    const inferredFields: InferredFieldName[] = [
      "taskType",
      "qualityRequirement",
      "batchEligibleShare",
    ];
    if (bucket.rawModel.toLowerCase() !== catalogModel.id.toLowerCase()) {
      inferredFields.push("modelId");
    }
    if (bucket.inferredRequests) {
      inferredFields.push("requestsPerMonth");
    }
    if (!hasExplicitCache) {
      inferredFields.push("repeatedPrefixShare");
    }

    lines.push({
      id,
      label: `CSV: ${bucket.rawModel}`,
      provider: catalogModel.provider,
      modelId: catalogModel.id,
      requestsPerMonth: Math.round(bucket.requests),
      avgInputTokens,
      avgOutputTokens,
      taskType: bucket.mapping.defaultTask,
      qualityRequirement: "good_enough",
      repeatedPrefixShare,
      batchEligibleShare: 0,
    });

    inferredMap[id] = inferredFields;
  }

  return {
    ok: true,
    lines,
    inferredMap,
    summaryNote: `Imported ${lines.length} workload ${lines.length === 1 ? "line" : "lines"} from CSV. Review any blue Inferred fields before calculating.`,
  };
}
