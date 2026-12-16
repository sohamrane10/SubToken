"use client";

import { useEffect, useState } from "react";
import { BookOpen, ExternalLink, RefreshCw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MODEL_CATALOG } from "@/data/models";
import type { ModelSpec } from "@/types/workload";

export function RateCardDrawer() {
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<ModelSpec[]>(MODEL_CATALOG);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncSource, setSyncSource] = useState<string>("static-fallback");
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch("/api/pricing")
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.ok || !Array.isArray(data.catalog)) return;
        setCatalog(data.catalog);
        setLastSyncedAt(data.lastSyncedAt ?? null);
        setSyncSource(data.source ?? "supabase-cache");
      })
      .catch(() => {
        // Retain fallback catalog silently if offline
      });
    return () => {
      active = false;
    };
  }, [open]);

  async function handleRefreshRates() {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/pricing", { method: "POST" });
      const data = await res.json();
      if (res.ok && data?.ok && Array.isArray(data.catalog)) {
        setCatalog(data.catalog);
        setLastSyncedAt(data.lastSyncedAt ?? null);
        setSyncSource(data.source ?? "openrouter-live");
      }
    } catch {
      // Retain existing rates if offline
    } finally {
      setIsRefreshing(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
      >
        <BookOpen className="h-3.5 w-3.5 text-blue-500" />
        Rate Card
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rate-card-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-4xl overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 id="rate-card-title" className="text-lg font-semibold">
                  Verified LLM Rate Card ({catalog.length} Models · 7 Providers)
                </h2>
                <p className="text-xs text-muted-foreground">
                  USD per 1M tokens ·{" "}
                  {lastSyncedAt
                    ? `Live sync: ${new Date(lastSyncedAt).toLocaleString()} (${syncSource})`
                    : "Checked 2026-12-16 against official provider docs."}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRefreshRates}
                  disabled={isRefreshing}
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                  />
                  {isRefreshing ? "Syncing..." : "Refresh Live Rates"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close rate card"
                  onClick={() => setOpen(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="max-h-[68vh] overflow-auto p-5">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border uppercase tracking-wider text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Model</th>
                    <th className="py-2 pr-3 font-medium">Tier / Score</th>
                    <th className="py-2 pr-3 font-medium">Input / 1M</th>
                    <th className="py-2 pr-3 font-medium">Output / 1M</th>
                    <th className="py-2 pr-3 font-medium">Cache Read</th>
                    <th className="py-2 pr-3 font-medium">Batch</th>
                    <th className="py-2 pr-3 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {catalog.map((m) => (
                    <tr
                      key={m.id}
                      className="border-b border-border/60 last:border-0"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold">{m.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {m.providerLabel}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant="outline" className="capitalize">
                          {m.qualityTier} · {m.intelligenceScore}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        ${m.inputPer1M.toFixed(3)}
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        ${m.outputPer1M.toFixed(3)}
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        {m.caching.supported
                          ? `$${m.caching.readPer1M.toFixed(3)} (≥${m.caching.minTokens})`
                          : "—"}
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        {m.batchDiscount > 0
                          ? `${Math.round(m.batchDiscount * 100)}% off`
                          : "—"}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant={m.rateStatus === "verified" ? "outline" : "secondary"}
                            className="px-1.5 py-0 text-[10px]"
                          >
                            {m.rateStatus === "verified" ? "Verified" : "Est."}
                          </Badge>
                          <a
                            href={m.pricingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-500 hover:underline"
                          >
                            Official
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
