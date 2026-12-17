"use client";

import { useMemo, useState } from "react";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { MODEL_CATALOG } from "@/data/models";
import {
  blockInvalidNumberKeys,
  clampIntegerInput,
} from "@/lib/import/input-validators";
import { calculateLineBreakdown } from "@/lib/cost-engine";
import { formatMoney } from "@/lib/format";
import type { TaskType } from "@/types/workload";

const TASK_CHOICES: { value: TaskType; label: string }[] = [
  { value: "chat", label: "Chat / Support" },
  { value: "classification_extraction", label: "Classification / Tagging" },
  { value: "summarisation", label: "Summarisation" },
  { value: "code_generation", label: "Code Generation" },
  { value: "rag_qa", label: "RAG / Q&A" },
  { value: "agentic_multi_step", label: "Agentic / Multi-step" },
];

export function EmbedWidget() {
  const [modelId, setModelId] = useState("gpt-6.3-astra");
  const [requestsPerMonth, setRequestsPerMonth] = useState(50_000);
  const [taskType, setTaskType] = useState<TaskType>("chat");

  const breakdown = useMemo(() => {
    const model =
      MODEL_CATALOG.find((m) => m.id === modelId) ?? MODEL_CATALOG[0];
    return calculateLineBreakdown({
      id: "embed-1",
      label: "Embedded Estimate",
      provider: model.provider,
      modelId: model.id,
      requestsPerMonth,
      avgInputTokens: 2000,
      avgOutputTokens: 400,
      taskType,
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 50,
      batchEligibleShare: 0,
    });
  }, [modelId, requestsPerMonth, taskType]);

  return (
    <div className="mx-auto flex min-h-[410px] max-w-[540px] flex-col justify-between rounded-xl bg-white p-5 text-zinc-950">
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-zinc-950 font-mono text-[11px] font-bold text-blue-400">
              ST
            </span>
            <span className="text-sm font-semibold tracking-tight">
              SubToken Quick Estimator
            </span>
          </div>
          <span className="font-mono text-[11px] text-zinc-500">
            Meterline Rates
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="embed-model" className="text-xs">
              Current Model
            </Label>
            <Select
              id="embed-model"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
            >
              {MODEL_CATALOG.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.providerLabel}: {m.name} (${m.inputPer1M}/${m.outputPer1M})
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="embed-reqs" className="text-xs">
              Requests / month
            </Label>
            <Input
              id="embed-reqs"
              type="number"
              inputMode="numeric"
              min={0}
              max={1000000000}
              step={1000}
              value={requestsPerMonth}
              onKeyDown={blockInvalidNumberKeys}
              onChange={(e) =>
                setRequestsPerMonth(
                  clampIntegerInput(e.target.value, 0, 1_000_000_000)
                )
              }
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="embed-task" className="text-xs">
              Task Type
            </Label>
            <Select
              id="embed-task"
              value={taskType}
              onChange={(e) => setTaskType(e.target.value as TaskType)}
            >
              {TASK_CHOICES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
          <div>
            <div className="text-[11px] text-zinc-500">Current Spend</div>
            <div className="font-mono text-xl font-bold tabular-nums">
              {formatMoney(breakdown.currentMonthlyCost)}/mo
            </div>
          </div>
          <div>
            <div className="text-[11px] text-blue-700">Potential Savings</div>
            <div className="font-mono text-xl font-bold tabular-nums text-blue-600">
              {formatMoney(breakdown.totalMonthlySavings)}/mo
            </div>
          </div>
          <div className="col-span-2 flex items-center gap-1.5 border-t border-zinc-200 pt-2 text-xs text-zinc-600">
            <span>Recommended:</span>
            <ArrowRight className="h-3.5 w-3.5 text-zinc-400" />
            <strong className="text-zinc-950">
              {breakdown.recommendedModel.name}
            </strong>
            <span className="text-zinc-500">(2k in / 400 out baseline)</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs">
        <span className="text-zinc-500">Deterministic pricing · Zero AI math</span>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
        >
          Full multi-line audit
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
