"use client";

import { useState } from "react";
import { FlaskConical, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SPOT_CHECK_CONFIG } from "@/lib/schemas/spot-check";
import { sanitizePlainText } from "@/lib/import/input-validators";
import type { LineCostBreakdown } from "@/types/workload";

interface SpotCheckSide {
  label: string;
  modelName: string;
  executedWith: string;
  latencyMs: number;
  wordCount?: number;
  outputTokens?: number;
  outputText: string;
}

interface SpotCheckEval {
  keywordSimilarityPct: number;
  latencyDeltaMs: number;
}

interface SpotCheckCardProps {
  lines: LineCostBreakdown[];
}

export function SpotCheckCard({ lines }: SpotCheckCardProps) {
  const [selectedLineId, setSelectedLineId] = useState(lines[0]?.lineId ?? "");
  const [prompt, setPrompt] = useState(
    "A customer writes: 'I was double-charged on invoice #4491 and my team cannot log in.' Classify urgency, extract invoice ID, and draft a 2-sentence reply."
  );
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    current: SpotCheckSide;
    recommended: SpotCheckSide;
    evaluation?: SpotCheckEval;
  } | null>(null);

  const activeLine =
    lines.find((l) => l.lineId === selectedLineId) ?? lines[0];

  if (!activeLine) return null;

  async function handleRunSpotCheck(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsRunning(true);

    try {
      const res = await fetch("/api/spot-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          currentModelId: activeLine.currentModel.id,
          recommendedModelId: activeLine.recommendedModel.id,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Unable to run spot-check right now.");
        return;
      }
      setResult({
        current: data.current,
        recommended: data.recommended,
        evaluation: data.evaluation,
      });
    } catch {
      setError("Network error running spot-check.");
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <Card className="border-border bg-card shadow-sm transition-colors hover:border-blue-500/40">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-xl">
            <FlaskConical className="h-5 w-5 text-blue-500" />
            Live Tier Spot-Check (Gemini Preview)
          </CardTitle>
          <Badge variant="outline" className="font-mono text-xs">
            Max {SPOT_CHECK_CONFIG.maxRequestsPerIpPerHour} runs/hr · {SPOT_CHECK_CONFIG.maxPromptChars} chars
          </Badge>
        </div>
        <CardDescription>
          Runs one live prompt on Gemini 4 Hydrogen (higher workhorse tier) vs. Gemini 3.5 Flash-Lite (small budget tier) so you can preview how a smaller tier handles your task before switching.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <form onSubmit={handleRunSpotCheck} className="space-y-3">
          {lines.length > 1 && (
            <div className="max-w-sm space-y-1">
              <Label htmlFor="spot-line-select">Workload Line</Label>
              <Select
                id="spot-line-select"
                value={activeLine.lineId}
                onChange={(e) => setSelectedLineId(e.target.value)}
              >
                {lines.map((l) => (
                  <option key={l.lineId} value={l.lineId}>
                    {l.label}: {l.currentModel.name} vs {l.recommendedModel.name}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="spot-prompt">Test Prompt</Label>
            <Textarea
              id="spot-prompt"
              value={prompt}
              maxLength={SPOT_CHECK_CONFIG.maxPromptChars}
              rows={3}
              onDrop={(e) => {
                if (e.dataTransfer?.files?.length) {
                  e.preventDefault();
                  setError("Spot-check accepts plain text prompts only.");
                }
              }}
              onChange={(e) => setPrompt(sanitizePlainText(e.target.value))}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                Executes live against Google Gemini API (workload proxy for {activeLine.currentModel.name} vs. {activeLine.recommendedModel.name}).
              </span>
              <span className="font-mono tabular-nums">
                {prompt.length}/{SPOT_CHECK_CONFIG.maxPromptChars}
              </span>
            </div>
          </div>

          <Button
            type="submit"
            variant="outline"
            disabled={isRunning}
            className="h-auto w-full whitespace-normal py-2.5 text-center leading-snug sm:w-auto"
          >
            <Play className="h-4 w-4 text-blue-500" />
            {isRunning
              ? "Running Gemini tier preview..."
              : "Run Gemini Tier Preview (4 Hydrogen vs 3.5 Flash-Lite)"}
          </Button>
        </form>

        {error && (
          <p className="text-sm font-medium text-destructive" role="alert">
            {error}
          </p>
        )}

        {result && (
          <div className="space-y-3 pt-2">
            {result.evaluation && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
                <span className="font-semibold text-foreground">
                  Automated Eval:
                </span>
                <Badge variant="outline" className="font-mono">
                  Keyword Overlap: {result.evaluation.keywordSimilarityPct}%
                </Badge>
                <Badge variant="outline" className="font-mono">
                  Latency Delta:{" "}
                  {result.evaluation.latencyDeltaMs >= 0
                    ? `${result.evaluation.latencyDeltaMs}ms faster`
                    : `${Math.abs(result.evaluation.latencyDeltaMs)}ms slower`}
                </Badge>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[result.current, result.recommended].map((side, idx) => (
                <div
                  key={side.label}
                  className={`space-y-2 rounded-lg border p-4 ${
                    idx === 1
                      ? "border-blue-500/40 bg-blue-500/10"
                      : "border-border bg-muted/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                    <div>
                      <div className="text-xs font-medium text-muted-foreground">
                        {side.label} Proxy ({side.modelName})
                      </div>
                      <div className="text-sm font-semibold">
                        Executed: {side.executedWith}
                      </div>
                    </div>
                    <Badge variant="outline" className="font-mono text-[11px]">
                      {side.latencyMs}ms
                      {side.wordCount !== undefined ? ` · ${side.wordCount}w` : ""}
                    </Badge>
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                    {side.outputText}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
