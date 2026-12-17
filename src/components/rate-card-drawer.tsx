"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, ExternalLink, RefreshCw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MODEL_CATALOG } from "@/data/models";
import type { ModelSpec } from "@/types/workload";

export function RateCardDrawer() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [catalog, setCatalog] = useState<ModelSpec[]>(MODEL_CATALOG);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncSource, setSyncSource] = useState<string>("static-fallback");
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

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

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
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

  const modalContent =
    open && mounted
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="rate-card-title"
            className="fixed inset-0 z-50 flex h-[100dvh] w-screen items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
            onClick={() => setOpen(false)}
          >
            <div
              className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-2xl sm:max-h-[85dvh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Fixed modal header */}
              <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3 sm:items-center sm:px-5 sm:py-4">
                <div className="min-w-0 flex-1">
                  <h2
                    id="rate-card-title"
                    className="text-base font-semibold sm:text-lg"
                  >
                    Verified LLM Rate Card ({catalog.length} Models · 7 Providers)
                  </h2>
                  <p className="mt-0.5 break-words text-xs text-muted-foreground">
                    USD per 1M tokens ·{" "}
                    {lastSyncedAt
                      ? `Live sync: ${new Date(lastSyncedAt).toLocaleString()} (${syncSource})`
                      : "Checked 2026-12-16 against official provider docs."}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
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
                    <span>{isRefreshing ? "Syncing..." : "Refresh Rates"}</span>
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

              {/* Viewport-contained scrollable body */}
              <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
                {/* Mobile stacked card layout (zero horizontal clipping) */}
                <div className="grid grid-cols-1 gap-2.5 md:hidden">
                  {catalog.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-border bg-muted/20 p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-foreground">
                            {m.name}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {m.providerLabel}
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className="shrink-0 capitalize"
                        >
                          {m.qualityTier} · {m.intelligenceScore}
                        </Badge>
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-border/60 pt-2 font-mono text-[11px]">
                        <div>
                          <span className="text-muted-foreground">Input: </span>
                          ${m.inputPer1M.toFixed(3)}/1M
                        </div>
                        <div>
                          <span className="text-muted-foreground">Output: </span>
                          ${m.outputPer1M.toFixed(3)}/1M
                        </div>
                        <div>
                          <span className="text-muted-foreground">Cache: </span>
                          {m.caching.supported
                            ? `$${m.caching.readPer1M.toFixed(3)}`
                            : "—"}
                        </div>
                        <div>
                          <span className="text-muted-foreground">Batch: </span>
                          {m.batchDiscount > 0
                            ? `${Math.round(m.batchDiscount * 100)}% off`
                            : "—"}
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-2">
                        <Badge
                          variant={
                            m.rateStatus === "verified"
                              ? "outline"
                              : "secondary"
                          }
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
                          Official Docs
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop / Tablet fitted table */}
                <table className="hidden w-full border-collapse text-left text-xs md:table">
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
                              variant={
                                m.rateStatus === "verified"
                                  ? "outline"
                                  : "secondary"
                              }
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
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap transition-colors hover:text-foreground"
      >
        <BookOpen className="h-3.5 w-3.5 text-blue-500" />
        <span>Rate Card</span>
      </button>
      {modalContent}
    </>
  );
}
