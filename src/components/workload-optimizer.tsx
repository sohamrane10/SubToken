"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Calculator,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { LeadCaptureCard } from "@/components/lead-capture-card";
import { ResultsDashboard } from "@/components/results-dashboard";
import { SpotCheckCard } from "@/components/spot-check-card";
import { TokenEstimator } from "@/components/token-estimator";
import { formatMoney } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MODEL_CATALOG, PROVIDERS, getModelsByProvider } from "@/data/models";
import {
  ROUTING_SPLIT_BY_TASK,
  calculatePortfolioReport,
} from "@/lib/cost-engine";
import { GEMINI_INTAKE_CONFIG } from "@/lib/gemini/config";
import { SAMPLE_USAGE_CSV, parseUsageCsv } from "@/lib/import/usage-csv";
import type { InferredFieldName } from "@/lib/schemas/intake";
import { WorkloadPortfolioSchema } from "@/lib/schemas/workload";
import type {
  ModelSpec,
  PortfolioCostReport,
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadLineInput,
} from "@/types/workload";

const STORAGE_KEY = "subtoken:workload-draft:v1";

const EXAMPLE_PROMPT =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const TASK_OPTIONS: { value: TaskType; label: string }[] = [
  { value: "chat", label: "Chat / Conversational" },
  { value: "classification_extraction", label: "Classification / Extraction" },
  { value: "summarisation", label: "Summarisation" },
  { value: "code_generation", label: "Code Generation" },
  { value: "rag_qa", label: "RAG / Q&A" },
  { value: "agentic_multi_step", label: "Agentic / Multi-step" },
];

const QUALITY_OPTIONS: { value: QualityRequirement; label: string }[] = [
  { value: "must_stay_frontier", label: "Must stay frontier" },
  { value: "good_enough", label: "Good enough is fine" },
  { value: "cheapest_that_works", label: "Cheapest that works" },
];

const STARTER_PRESETS: { name: string; lines: WorkloadLineInput[] }[] = [
  {
    name: "RAG Support Bot",
    lines: [
      {
        id: "preset-rag-1",
        label: "Customer Support RAG",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 80_000,
        avgInputTokens: 3200,
        avgOutputTokens: 450,
        taskType: "rag_qa",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 65,
        batchEligibleShare: 0,
      },
      {
        id: "preset-rag-2",
        label: "Nightly Ticket Tagging",
        provider: "openai",
        modelId: "gpt-6.2-sol",
        requestsPerMonth: 200_000,
        avgInputTokens: 600,
        avgOutputTokens: 60,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 35,
        batchEligibleShare: 100,
      },
    ],
  },
  {
    name: "Coding Copilot",
    lines: [
      {
        id: "preset-code-1",
        label: "PR Review & Refactoring",
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 60_000,
        avgInputTokens: 4500,
        avgOutputTokens: 900,
        taskType: "code_generation",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 55,
        batchEligibleShare: 0,
      },
    ],
  },
  {
    name: "Already Lean Stack",
    lines: [
      {
        id: "preset-lean-1",
        label: "High-Volume Tagging",
        provider: "mistral",
        modelId: "ministral-3-3b",
        requestsPerMonth: 120_000,
        avgInputTokens: 400,
        avgOutputTokens: 40,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0,
        batchEligibleShare: 50,
      },
    ],
  },
];

function createDefaultLine(index: number): WorkloadLineInput {
  return {
    id: `line-${Date.now()}-${index}`,
    label: `Workload ${index}`,
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 50_000,
    avgInputTokens: 2000,
    avgOutputTokens: 400,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 50,
    batchEligibleShare: 0,
  };
}

interface PersistedDraft {
  plainEnglish: string;
  lines: WorkloadLineInput[];
  inferredMap: Record<string, InferredFieldName[]>;
  reviewPending: boolean;
  hasCalculated: boolean;
  includeMeterlineDiscount: boolean;
}

export function WorkloadOptimizer() {
  const [plainEnglish, setPlainEnglish] = useState("");
  const [lines, setLines] = useState<WorkloadLineInput[]>([createDefaultLine(1)]);
  const [inferredMap, setInferredMap] = useState<
    Record<string, InferredFieldName[]>
  >({});
  const [reviewPending, setReviewPending] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [includeMeterlineDiscount, setIncludeMeterlineDiscount] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  const [liveCatalog, setLiveCatalog] = useState<ModelSpec[]>(MODEL_CATALOG);
  const [pricingLastSyncedAt, setPricingLastSyncedAt] = useState<string | null>(
    null
  );
  const [pricingSource, setPricingSource] = useState<string>("static-fallback");
  const [isRefreshingRates, setIsRefreshingRates] = useState(false);

  const [isExtracting, setIsExtracting] = useState(false);
  const [intakeMessage, setIntakeMessage] = useState<{
    type: "info" | "warning";
    text: string;
  } | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const formRef = useRef<HTMLDivElement>(null);
  const savePlaceholderRef = useRef<HTMLDivElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  // Restore draft from localStorage across page reloads
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedDraft>;
        if (typeof parsed.plainEnglish === "string") {
          setPlainEnglish(parsed.plainEnglish);
        }
        if (Array.isArray(parsed.lines) && parsed.lines.length > 0) {
          const check = WorkloadPortfolioSchema.safeParse(parsed.lines);
          if (check.success) {
            setLines(check.data);
          }
        }
        if (parsed.inferredMap && typeof parsed.inferredMap === "object") {
          setInferredMap(parsed.inferredMap);
        }
        if (typeof parsed.reviewPending === "boolean") {
          setReviewPending(parsed.reviewPending);
        }
        if (typeof parsed.hasCalculated === "boolean") {
          setHasCalculated(parsed.hasCalculated);
        }
        if (typeof parsed.includeMeterlineDiscount === "boolean") {
          setIncludeMeterlineDiscount(parsed.includeMeterlineDiscount);
        }
      }
    } catch {
      // Ignore corrupt localStorage entries
    } finally {
      setHydrated(true);
    }
  }, []);

  // Load live Supabase/OpenRouter synced model pricing on mount
  useEffect(() => {
    let active = true;
    fetch("/api/pricing")
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.ok || !Array.isArray(data.catalog)) return;
        setLiveCatalog(data.catalog);
        setPricingLastSyncedAt(data.lastSyncedAt ?? null);
        setPricingSource(data.source ?? "supabase-cache");
      })
      .catch(() => {
        // Keep bundled catalog when offline
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist draft to localStorage whenever state updates
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedDraft = {
        plainEnglish,
        lines,
        inferredMap,
        reviewPending,
        hasCalculated,
        includeMeterlineDiscount,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues
    }
  }, [
    hydrated,
    plainEnglish,
    lines,
    inferredMap,
    reviewPending,
    hasCalculated,
    includeMeterlineDiscount,
  ]);

  const report: PortfolioCostReport | null = useMemo(() => {
    if (!hasCalculated) return null;
    const valid = WorkloadPortfolioSchema.safeParse(lines);
    if (!valid.success) return null;
    return calculatePortfolioReport(valid.data, {
      includeMeterlineDiscount,
      catalogModels: liveCatalog,
    });
  }, [hasCalculated, lines, includeMeterlineDiscount, liveCatalog]);

  async function handleRefreshLiveRates() {
    setIsRefreshingRates(true);
    try {
      const res = await fetch("/api/pricing", { method: "POST" });
      const data = await res.json();
      if (res.ok && data?.ok && Array.isArray(data.catalog)) {
        setLiveCatalog(data.catalog);
        setPricingLastSyncedAt(data.lastSyncedAt ?? null);
        setPricingSource(data.source ?? "openrouter-live");
        setIntakeMessage({
          type: "info",
          text: `Live pricing synced (${data.updatedCount ?? 0} models updated via ${data.source}).`,
        });
      } else {
        setIntakeMessage({
          type: "warning",
          text: data?.error ?? "Rate refresh throttled; using last cached rates.",
        });
      }
    } catch {
      setIntakeMessage({
        type: "warning",
        text: "Could not reach live pricing feed; using verified local catalog.",
      });
    } finally {
      setIsRefreshingRates(false);
    }
  }

  function updateLine(
    lineId: string,
    patch: Partial<WorkloadLineInput>,
    clearInferredField?: InferredFieldName
  ) {
    setLines((prev) =>
      prev.map((line) => (line.id === lineId ? { ...line, ...patch } : line))
    );

    if (clearInferredField) {
      setInferredMap((prev) => {
        const current = prev[lineId] ?? [];
        return {
          ...prev,
          [lineId]: current.filter((f) => f !== clearInferredField),
        };
      });
    }
  }

  function handleProviderChange(lineId: string, provider: ProviderId) {
    const models = getModelsByProvider(provider);
    const defaultModel = models[0];
    updateLine(
      lineId,
      {
        provider,
        modelId: defaultModel ? defaultModel.id : "gpt-6.3-astra",
      },
      "provider"
    );
    setInferredMap((prev) => ({
      ...prev,
      [lineId]: (prev[lineId] ?? []).filter(
        (f) => f !== "provider" && f !== "modelId"
      ),
    }));
  }

  function handleAddLine() {
    if (lines.length >= 10) return;
    setLines((prev) => [...prev, createDefaultLine(prev.length + 1)]);
  }

  function handleRemoveLine(lineId: string) {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((l) => l.id !== lineId));
    setInferredMap((prev) => {
      const next = { ...prev };
      delete next[lineId];
      return next;
    });
  }

  function handleApplyPreset(presetLines: WorkloadLineInput[], presetName: string) {
    setLines(presetLines.map((l, idx) => ({ ...l, id: `preset-${Date.now()}-${idx}` })));
    setInferredMap({});
    setReviewPending(false);
    setHasCalculated(true);
    setValidationError(null);
    setIntakeMessage({
      type: "info",
      text: `Loaded "${presetName}" preset and calculated deterministic savings below.`,
    });
  }

  function applyCsvContent(csvText: string) {
    const parsed = parseUsageCsv(csvText);
    if (!parsed.ok) {
      setIntakeMessage({ type: "warning", text: parsed.error });
      return;
    }
    setLines(parsed.lines);
    setInferredMap(parsed.inferredMap);
    setReviewPending(true);
    setHasCalculated(false);
    setValidationError(null);
    setIntakeMessage({ type: "info", text: parsed.summaryNote });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleCsvFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 512 * 1024) {
      setIntakeMessage({
        type: "warning",
        text: "CSV file is too large (max 512 KB).",
      });
      return;
    }
    const text = await file.text();
    applyCsvContent(text);
  }

  function handleReset() {
    setPlainEnglish("");
    setLines([createDefaultLine(1)]);
    setInferredMap({});
    setReviewPending(false);
    setHasCalculated(false);
    setIntakeMessage(null);
    setValidationError(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  async function handleExtractWithAi(e: React.FormEvent) {
    e.preventDefault();
    setValidationError(null);
    setIntakeMessage(null);

    if (plainEnglish.trim().length < 5) {
      setIntakeMessage({
        type: "warning",
        text: "Describe your workload in at least a few words, or edit the manual form directly below.",
      });
      return;
    }

    setIsExtracting(true);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: plainEnglish }),
      });

      const data = await res.json();

      if (!data.ok || data.fallback) {
        setIntakeMessage({
          type: "warning",
          text:
            data.reason ||
            "AI intake could not extract your workload. Please use the manual form below.",
        });
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      const nextLines: WorkloadLineInput[] = data.lines.map(
        (item: WorkloadLineInput & { inferredFields?: InferredFieldName[] }) => ({
          id: item.id,
          label: item.label,
          provider: item.provider,
          modelId: item.modelId,
          requestsPerMonth: item.requestsPerMonth,
          avgInputTokens: item.avgInputTokens,
          avgOutputTokens: item.avgOutputTokens,
          taskType: item.taskType,
          qualityRequirement: item.qualityRequirement,
          repeatedPrefixShare: item.repeatedPrefixShare,
          batchEligibleShare: item.batchEligibleShare,
        })
      );

      const nextInferred: Record<string, InferredFieldName[]> = {};
      for (const item of data.lines) {
        nextInferred[item.id] = item.inferredFields ?? [];
      }

      setLines(nextLines);
      setInferredMap(nextInferred);
      // Require user review before computing costs
      setReviewPending(true);
      setHasCalculated(false);
      setIntakeMessage({
        type: "info",
        text: `Extracted ${nextLines.length} workload ${nextLines.length === 1 ? "line" : "lines"}. Review and adjust any "Inferred" fields below before calculating savings.`,
      });
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch {
      setIntakeMessage({
        type: "warning",
        text: "Network error reaching AI intake. Switched to manual workload entry below.",
      });
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } finally {
      setIsExtracting(false);
    }
  }

  function handleCalculate(e: React.FormEvent) {
    e.preventDefault();
    const check = WorkloadPortfolioSchema.safeParse(lines);
    if (!check.success) {
      setValidationError(
        check.error.issues[0]?.message ??
          "Please verify all numeric workload inputs are valid."
      );
      return;
    }
    setValidationError(null);
    setReviewPending(false);
    setHasCalculated(true);
  }

  function isFieldInferred(lineId: string, field: InferredFieldName): boolean {
    return (inferredMap[lineId] ?? []).includes(field);
  }

  return (
    <div className="space-y-8">
      {/* Step 1: Plain-English AI Intake */}
      <Card className="border-border bg-card shadow-sm transition-colors hover:border-blue-500/40">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="h-5 w-5 text-blue-500" />
              Describe Your LLM Workload in Plain English
            </CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPlainEnglish(EXAMPLE_PROMPT)}
            >
              Load example
            </Button>
          </div>
          <CardDescription>
            Not sure about exact token counts? Describe your stack and traffic, and
            Gemini extracts structured lines for you to review before any deterministic math runs.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleExtractWithAi} className="space-y-3">
            <div>
              <Label htmlFor="plain-english-intake" className="sr-only">
                Workload description
              </Label>
              <Textarea
                id="plain-english-intake"
                value={plainEnglish}
                onChange={(e) => setPlainEnglish(e.target.value)}
                maxLength={GEMINI_INTAKE_CONFIG.maxInputChars}
                rows={3}
                placeholder={EXAMPLE_PROMPT}
              />
              <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  AI is used only to fill the form below; all cost math is deterministic.
                </span>
                <span className="tabular-nums">
                  {plainEnglish.length}/{GEMINI_INTAKE_CONFIG.maxInputChars}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={isExtracting}>
                <Wand2 className="h-4 w-4" />
                {isExtracting ? "Extracting workload..." : "Extract Workload Fields"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  formRef.current?.scrollIntoView({ behavior: "smooth" })
                }
              >
                Enter manually instead
              </Button>
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                aria-label="Import OpenAI or Anthropic usage CSV"
                onChange={handleCsvFileChange}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => csvInputRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
                Import Usage CSV
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => applyCsvContent(SAMPLE_USAGE_CSV)}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Try sample CSV
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
              <span className="text-xs font-medium text-muted-foreground">
                Quick presets:
              </span>
              {STARTER_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => handleApplyPreset(preset.lines, preset.name)}
                  className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500/60 hover:bg-blue-500/10 hover:text-blue-400"
                >
                  {preset.name}
                </button>
              ))}
            </div>

            {intakeMessage && (
              <div
                role="status"
                aria-live="polite"
                className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
                  intakeMessage.type === "warning"
                    ? "border-border bg-muted/60 text-foreground"
                    : "border-blue-500/40 bg-blue-500/10 text-foreground"
                }`}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                <span>{intakeMessage.text}</span>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Step 2: Structured Manual / Review Workload Form */}
      <div ref={formRef} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              {reviewPending
                ? "Review & Edit Extracted Workload"
                : "Workload Configuration"}
            </h2>
            <p className="text-sm text-muted-foreground">
              Changes persist automatically across page reloads. Add separate lines for
              different prompts or batch jobs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
              {pricingLastSyncedAt
                ? `Rates synced (${pricingSource})`
                : "Verified local rates"}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefreshLiveRates}
              disabled={isRefreshingRates}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshingRates ? "animate-spin" : ""}`}
              />
              {isRefreshingRates ? "Syncing..." : "Refresh Live Rates"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddLine}
              disabled={lines.length >= 10}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Workload Line
            </Button>
          </div>
        </div>

        <TokenEstimator
          onApplyEstimate={(avgInputTokens, repeatedPrefixShare) => {
            const first = lines[0];
            if (!first) return;
            updateLine(first.id, { avgInputTokens, repeatedPrefixShare });
            setIntakeMessage({
              type: "info",
              text: `Applied ${avgInputTokens} input tokens and ${repeatedPrefixShare}% prefix share to "${first.label}".`,
            });
          }}
        />

        <form onSubmit={handleCalculate} className="space-y-4">
          {lines.map((line, index) => {
            const liveForProvider = liveCatalog.filter(
              (m) => m.provider === line.provider
            );
            const providerModels =
              liveForProvider.length > 0
                ? liveForProvider
                : getModelsByProvider(line.provider);

            return (
              <Card key={line.id}>
                <CardHeader className="pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-1 items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 font-mono text-xs font-semibold text-white">
                        {index + 1}
                      </span>
                      <div className="w-full max-w-sm">
                        <Label htmlFor={`label-${line.id}`} className="sr-only">
                          Workload name
                        </Label>
                        <Input
                          id={`label-${line.id}`}
                          value={line.label}
                          onChange={(e) =>
                            updateLine(line.id, { label: e.target.value })
                          }
                          placeholder="e.g., Support Chat Bot"
                          required
                        />
                      </div>
                    </div>

                    {lines.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveLine(line.id)}
                        aria-label={`Remove ${line.label}`}
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Provider */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`provider-${line.id}`}>Current Provider</Label>
                      {isFieldInferred(line.id, "provider") && (
                        <Badge variant="inferred">Inferred</Badge>
                      )}
                    </div>
                    <Select
                      id={`provider-${line.id}`}
                      value={line.provider}
                      onChange={(e) =>
                        handleProviderChange(line.id, e.target.value as ProviderId)
                      }
                    >
                      {PROVIDERS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  {/* Model */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`model-${line.id}`}>Current Model</Label>
                      {isFieldInferred(line.id, "modelId") && (
                        <Badge variant="inferred">Inferred</Badge>
                      )}
                    </div>
                    <Select
                      id={`model-${line.id}`}
                      value={line.modelId}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          { modelId: e.target.value },
                          "modelId"
                        )
                      }
                    >
                      {providerModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                        </option>
                      ))}
                    </Select>
                  </div>

                  {/* Task Type */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`task-${line.id}`}>Task Type</Label>
                      {isFieldInferred(line.id, "taskType") && (
                        <Badge variant="inferred">Inferred</Badge>
                      )}
                    </div>
                    <Select
                      id={`task-${line.id}`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          { taskType: e.target.value as TaskType },
                          "taskType"
                        )
                      }
                    >
                      {TASK_OPTIONS.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  {/* Quality Requirement */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`quality-${line.id}`}>Quality Requirement</Label>
                      {isFieldInferred(line.id, "qualityRequirement") && (
                        <Badge variant="inferred">Inferred</Badge>
                      )}
                    </div>
                    <Select
                      id={`quality-${line.id}`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          {
                            qualityRequirement: e.target
                              .value as QualityRequirement,
                          },
                          "qualityRequirement"
                        )
                      }
                    >
                      {QUALITY_OPTIONS.map((q) => (
                        <option key={q.value} value={q.value}>
                          {q.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  {/* Requests / month */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`reqs-${line.id}`}>Requests / month</Label>
                      {isFieldInferred(line.id, "requestsPerMonth") && (
                        <Badge variant="inferred">Inferred</Badge>
                      )}
                    </div>
                    <Input
                      id={`reqs-${line.id}`}
                      type="number"
                      min={0}
                      step={100}
                      value={line.requestsPerMonth}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          { requestsPerMonth: Number(e.target.value) || 0 },
                          "requestsPerMonth"
                        )
                      }
                      required
                    />
                  </div>

                  {/* Avg Input Tokens */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`in-tok-${line.id}`}>Avg Input Tokens</Label>
                      {isFieldInferred(line.id, "avgInputTokens") && (
                        <Badge variant="inferred">Inferred</Badge>
                      )}
                    </div>
                    <Input
                      id={`in-tok-${line.id}`}
                      type="number"
                      min={0}
                      step={50}
                      value={line.avgInputTokens}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          { avgInputTokens: Number(e.target.value) || 0 },
                          "avgInputTokens"
                        )
                      }
                      required
                    />
                  </div>

                  {/* Avg Output Tokens */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`out-tok-${line.id}`}>Avg Output Tokens</Label>
                      {isFieldInferred(line.id, "avgOutputTokens") && (
                        <Badge variant="inferred">Inferred</Badge>
                      )}
                    </div>
                    <Input
                      id={`out-tok-${line.id}`}
                      type="number"
                      min={0}
                      step={25}
                      value={line.avgOutputTokens}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          { avgOutputTokens: Number(e.target.value) || 0 },
                          "avgOutputTokens"
                        )
                      }
                      required
                    />
                  </div>

                  {/* Repeated Prefix %, Batch %, and Configurable Routing % */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1">
                        <Label htmlFor={`prefix-${line.id}`} className="text-xs">
                          Prefix %
                        </Label>
                        {isFieldInferred(line.id, "repeatedPrefixShare") && (
                          <Badge variant="inferred" className="px-1 text-[10px]">
                            Inferred
                          </Badge>
                        )}
                      </div>
                      <Input
                        id={`prefix-${line.id}`}
                        type="number"
                        min={0}
                        max={100}
                        value={line.repeatedPrefixShare}
                        onChange={(e) =>
                          updateLine(
                            line.id,
                            {
                              repeatedPrefixShare: Math.min(
                                100,
                                Math.max(0, Number(e.target.value) || 0)
                              ),
                            },
                            "repeatedPrefixShare"
                          )
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1">
                        <Label htmlFor={`batch-${line.id}`} className="text-xs">
                          Batch %
                        </Label>
                        {isFieldInferred(line.id, "batchEligibleShare") && (
                          <Badge variant="inferred" className="px-1 text-[10px]">
                            Inferred
                          </Badge>
                        )}
                      </div>
                      <Input
                        id={`batch-${line.id}`}
                        type="number"
                        min={0}
                        max={100}
                        value={line.batchEligibleShare}
                        onChange={(e) =>
                          updateLine(
                            line.id,
                            {
                              batchEligibleShare: Math.min(
                                100,
                                Math.max(0, Number(e.target.value) || 0)
                              ),
                            },
                            "batchEligibleShare"
                          )
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`routing-${line.id}`} className="text-xs">
                        Routing %
                      </Label>
                      <Input
                        id={`routing-${line.id}`}
                        type="number"
                        min={0}
                        max={100}
                        value={
                          line.routingSplitPct ??
                          ROUTING_SPLIT_BY_TASK[line.taskType].splitPct
                        }
                        onChange={(e) =>
                          updateLine(line.id, {
                            routingSplitPct: Math.min(
                              100,
                              Math.max(0, Number(e.target.value) || 0)
                            ),
                          })
                        }
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {validationError && (
            <p className="text-sm font-medium text-destructive" role="alert">
              {validationError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-4">
              <Button type="submit" size="lg">
                <Calculator className="h-4 w-4" />
                {hasCalculated
                  ? "Recalculate Cost Breakdown"
                  : "Calculate Cost Breakdown"}
              </Button>
              {reviewPending && (
                <span className="text-xs font-medium text-blue-500">
                  Review any &ldquo;Inferred&rdquo; badges above, then click Calculate.
                </span>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={includeMeterlineDiscount}
                onChange={(e) => setIncludeMeterlineDiscount(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-blue-600"
              />
              <span>
                Include optional Meterline 20% committed-capacity estimate
              </span>
            </label>
          </div>
        </form>
      </div>

      {/* Step 3: Deterministic Results Dashboard & Post-Result Lead Capture */}
      {report && (
        <div className="space-y-8 pt-4">
          <ResultsDashboard
            report={report}
            onJumpToSave={() =>
              savePlaceholderRef.current?.scrollIntoView({ behavior: "smooth" })
            }
          />
          <SpotCheckCard lines={report.lines} />
          <div ref={savePlaceholderRef}>
            <LeadCaptureCard lines={lines} report={report} />
          </div>

          {/* Sticky summary pill for quick reference while editing or reading */}
          <div className="no-print fixed bottom-4 right-4 z-30 hidden items-center gap-3 rounded-full border border-blue-500/40 bg-zinc-950/90 px-4 py-2 text-xs text-white shadow-xl backdrop-blur-md md:flex">
            <span className="font-mono text-zinc-400">
              {formatMoney(report.totals.currentMonthlyCost)} →{" "}
              <strong className="text-blue-400">
                {formatMoney(report.totals.optimizedMonthlyCost)}/mo
              </strong>
            </span>
            <span className="text-zinc-600">|</span>
            <span className="font-mono font-semibold text-white">
              Save {formatMoney(report.totals.annualSavingsTotal)}/yr
            </span>
            <button
              type="button"
              onClick={() =>
                savePlaceholderRef.current?.scrollIntoView({
                  behavior: "smooth",
                })
              }
              className="rounded-full bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-blue-500"
            >
              Save Report
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
