"use client";

import { useState } from "react";
import { Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { sanitizePlainText } from "@/lib/import/input-validators";

interface TokenEstimatorProps {
  onApplyEstimate: (avgInputTokens: number, repeatedPrefixShare: number) => void;
}

/** Deterministic subword-style heuristic (~4 chars/token) with zero API calls */
function estimateTokensFromText(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const charEst = Math.ceil(trimmed.length / 4);
  const wordEst = Math.ceil(trimmed.split(/\s+/).length * 1.33);
  return Math.round((charEst + wordEst) / 2);
}

export function TokenEstimator({ onApplyEstimate }: TokenEstimatorProps) {
  const [open, setOpen] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [userPrompt, setUserPrompt] = useState("");

  const sysTokens = estimateTokensFromText(systemPrompt);
  const usrTokens = estimateTokensFromText(userPrompt);
  const totalTokens = sysTokens + usrTokens;
  const prefixPct =
    totalTokens > 0 ? Math.round((sysTokens / totalTokens) * 100) : 0;

  return (
    <div className="rounded-lg border border-border/80 bg-muted/20 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Calculator className="h-3.5 w-3.5 text-blue-500" />
          Need help estimating input tokens &amp; prefix %?
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Hide token estimator" : "Open prompt token estimator"}
        </Button>
      </div>

      {open && (
        <div className="mt-3 space-y-3 border-t border-border pt-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="est-sys-prompt" className="text-xs">
                Sample System Prompt / Shared Context
              </Label>
              <Textarea
                id="est-sys-prompt"
                rows={3}
                maxLength={12000}
                value={systemPrompt}
                onDrop={(e) => {
                  if (e.dataTransfer?.files?.length) e.preventDefault();
                }}
                onChange={(e) => setSystemPrompt(sanitizePlainText(e.target.value))}
                placeholder="Paste your static system instructions or few-shot examples..."
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="est-usr-prompt" className="text-xs">
                Sample Dynamic User Message
              </Label>
              <Textarea
                id="est-usr-prompt"
                rows={3}
                maxLength={12000}
                value={userPrompt}
                onDrop={(e) => {
                  if (e.dataTransfer?.files?.length) e.preventDefault();
                }}
                onChange={(e) => setUserPrompt(sanitizePlainText(e.target.value))}
                placeholder="Paste a typical user query or retrieved context chunk..."
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="font-mono text-xs text-muted-foreground">
              Est. total input:{" "}
              <strong className="text-foreground">{totalTokens} tokens</strong>{" "}
              (System prefix:{" "}
              <strong className="text-blue-500">{prefixPct}%</strong>)
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={totalTokens === 0}
              onClick={() => onApplyEstimate(totalTokens, prefixPct)}
            >
              Apply to Workload #1
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
