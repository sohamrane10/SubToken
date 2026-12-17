"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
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
import {
  blockInvalidNumberKeys,
  clampIntegerInput,
  isLikelyPlainText,
  sanitizePlainText,
  validateCsvUploadMetadata,
} from "@/lib/import/input-validators";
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

  const intakeCardRef = useRef<HTMLDivElement>(null);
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

    const metaCheck = validateCsvUploadMetadata(file);
    if (!metaCheck.ok) {
      setIntakeMessage({
        type: "warning",
        text: metaCheck.error,
      });
      return;
    }

    const text = await file.text();
    if (!isLikelyPlainText(text)) {
      setIntakeMessage({
        type: "warning",
        text: "Rejected non-text or binary file content. Please export a plain UTF-8 .csv usage file.",
      });
      return;
    }
    applyCsvContent(text);
  }

  function handleReset(scrollToStart = false) {
    setPlainEnglish("");
    setLines([createDefaultLine(1)]);
    setInferredMap({});
    setReviewPending(false);
    setHasCalculated(false);
    setIncludeMeterlineDiscount(true);
    setIntakeMessage(null);
    setValidationError(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    if (scrollToStart) {
      intakeCardRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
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

  const resultsSpaceClass = report ? "space-y-8 pb-20 md:pb-0" : "space-y-8";

  return (
    <div className={resultsSpaceClass}>
      {/* Step 1: Plain-English AI Intake */}
      <div ref={intakeCardRef} className="scroll-mt-20">
        <Card className="border-border bg-card shadow-sm transition-colors hover:border-blue-500/40">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="h-5 w-5 shrink-0 text-blue-500" />
                <span>Describe Your LLM Workload in Plain English</span>
              </CardTitle>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPlainEnglish(EXAMPLE_PROMPT)}
                >
                  Load example
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleReset(true)}
                  title="Scrap current workload and start over"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restart
                </Button>
              </div>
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
                  onChange={(e) =>
                    setPlainEnglish(sanitizePlainText(e.target.value))
                  }
                  onDrop={(e) => {
                    if (e.dataTransfer?.files?.length) {
                      e.preventDefault();
                      setIntakeMessage({
                        type: "warning",
                        text: "Plain-English intake accepts typed text only. Use \"Import Usage CSV\" for .csv files.",
                      });
                    }
                  }}
                  maxLength={GEMINI_INTAKE_CONFIG.maxInputChars}
                  rows={3}
                  placeholder={EXAMPLE_PROMPT}
                />
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    Text input only · all cost math stays 100% deterministic.
                  </span>
                  <span className="tabular-nums">
                    {plainEnglish.length}/{GEMINI_INTAKE_CONFIG.maxInputChars}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <Button type="submit" disabled={isExtracting} className="w-full sm:w-auto">
                  <Wand2 className="h-4 w-4" />
                  {isExtracting ? "Extracting workload..." : "Extract Workload Fields"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:w-auto"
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
                  aria-label="Import OpenAI or Anthropic usage CSV (.csv files only)"
                  onChange={handleCsvFileChange}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() => csvInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" />
                  Import Usage CSV (.csv)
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
                  <span className="min-w-0 break-words">{intakeMessage.text}</span>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Step 2: Structured Manual / Review Workload Form */}
      <div ref={formRef} className="scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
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
              onClick={() => handleReset(true)}
              title="Scrap current workload and start over"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart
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
                          maxLength={80}
                          value={line.label}
                          onChange={(e) =>
                            updateLine(line.id, {
                              label: sanitizePlainText(e.target.value),
                            })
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
                    {line.taskType === "rag_qa" && (
                      <p className="text-[11px] leading-snug text-muted-foreground">
                        RAG / Q&amp;A caches shared retrieved context prefixes and models a configurable 30% easy-lookup routing split by default.
                      </p>
                    )}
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
                      inputMode="numeric"
                      min={0}
                      max={1000000000}
                      step={100}
                      value={line.requestsPerMonth}
                      onKeyDown={blockInvalidNumberKeys}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          {
                            requestsPerMonth: clampIntegerInput(
                              e.target.value,
                              0,
                              1_000_000_000
                            ),
                          },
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
                      inputMode="numeric"
                      min={0}
                      max={2000000}
                      step={50}
                      value={line.avgInputTokens}
                      onKeyDown={blockInvalidNumberKeys}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          {
                            avgInputTokens: clampIntegerInput(
                              e.target.value,
                              0,
                              2_000_000
                            ),
                          },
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
                      inputMode="numeric"
                      min={0}
                      max={2000000}
                      step={25}
                      value={line.avgOutputTokens}
                      onKeyDown={blockInvalidNumberKeys}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          {
                            avgOutputTokens: clampIntegerInput(
                              e.target.value,
                              0,
                              2_000_000
                            ),
                          },
                          "avgOutputTokens"
                        )
                      }
                      required
                    />
                  </div>

                  {/* Repeated Prefix %, Batch %, and Configurable Routing % */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-2">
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
                        inputMode="numeric"
                        min={0}
                        max={100}
                        value={line.repeatedPrefixShare}
                        onKeyDown={blockInvalidNumberKeys}
                        onChange={(e) =>
                          updateLine(
                            line.id,
                            {
                              repeatedPrefixShare: clampIntegerInput(
                                e.target.value,
                                0,
                                100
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
                        inputMode="numeric"
                        min={0}
                        max={100}
                        value={line.batchEligibleShare}
                        onKeyDown={blockInvalidNumberKeys}
                        onChange={(e) =>
                          updateLine(
                            line.id,
                            {
                              batchEligibleShare: clampIntegerInput(
                                e.target.value,
                                0,
                                100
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
                        inputMode="numeric"
                        min={0}
                        max={100}
                        value={
                          line.routingSplitPct ??
                          ROUTING_SPLIT_BY_TASK[line.taskType].splitPct
                        }
                        onKeyDown={blockInvalidNumberKeys}
                        onChange={(e) =>
                          updateLine(line.id, {
                            routingSplitPct: clampIntegerInput(
                              e.target.value,
                              0,
                              100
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
            <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto sm:gap-4">
              <Button type="submit" size="lg" className="w-full sm:w-auto">
                <Calculator className="h-4 w-4" />
                {hasCalculated
                  ? "Recalculate Cost Breakdown"
                  : "Calculate Cost Breakdown"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => handleReset(true)}
                className="w-full sm:w-auto"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Fresh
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
            onBackToForm={() =>
              formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
            onRestart={() => handleReset(true)}
            onJumpToSave={() =>
              savePlaceholderRef.current?.scrollIntoView({ behavior: "smooth" })
            }
          />
          <SpotCheckCard lines={report.lines} />
          <div ref={savePlaceholderRef}>
            <LeadCaptureCard lines={lines} report={report} />
          </div>

          {/* Sticky summary bar (responsive across mobile & desktop) */}
          <div className="no-print fixed inset-x-3 bottom-3 z-30 flex items-center justify-between gap-2 rounded-full border border-blue-500/40 bg-zinc-950/95 px-3 py-2 text-xs text-white shadow-xl backdrop-blur-md md:inset-x-auto md:bottom-4 md:right-4 md:gap-3 md:px-4">
            <button
              type="button"
              onClick={() =>
                formRef.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                })
              }
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-zinc-700 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-blue-500 hover:text-white"
            >
              <ArrowLeft className="h-3 w-3" />
              Back
            </button>

            <div className="min-w-0 truncate font-mono text-[11px] sm:text-xs">
              <span className="hidden text-zinc-400 sm:inline">
                {formatMoney(report.totals.currentMonthlyCost)} →{" "}
              </span>
              <strong className="text-blue-400">
                {formatMoney(report.totals.optimizedMonthlyCost)}/mo
              </strong>
              <span className="hidden text-zinc-600 md:inline"> | </span>
              <span className="hidden font-semibold text-white md:inline">
                Save {formatMoney(report.totals.annualSavingsTotal)}/yr
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleReset(true)}
                className="inline-flex items-center gap-1 rounded-full border border-zinc-700 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-blue-500 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Restart
              </button>
              <button
                type="button"
                onClick={() =>
                  savePlaceholderRef.current?.scrollIntoView({
                    behavior: "smooth",
                  })
                }
                className="rounded-full bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-blue-500"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
