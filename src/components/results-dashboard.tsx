"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Info,
  Printer,
  RotateCcw,
  Sparkles,
  TrendingDown,
} from "lucide-react";

const LeverChart = dynamic(
  () => import("@/components/lever-chart").then((mod) => mod.LeverChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 w-full animate-pulse rounded-lg bg-muted" />
    ),
  }
);
const WorkloadCompareChart = dynamic(
  () =>
    import("@/components/workload-compare-chart").then(
      (mod) => mod.WorkloadCompareChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 w-full animate-pulse rounded-lg bg-muted" />
    ),
  }
);
const ParetoChart = dynamic(
  () => import("@/components/pareto-chart").then((mod) => mod.ParetoChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 w-full animate-pulse rounded-lg bg-muted" />
    ),
  }
);
import { Reveal } from "@/components/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatReportAsMarkdown } from "@/lib/export/markdown-report";
import { formatMoney } from "@/lib/format";
import type { PortfolioCostReport } from "@/types/workload";

interface ResultsDashboardProps {
  report: PortfolioCostReport;
  isPublicView?: boolean;
  onJumpToSave?: () => void;
  onBackToForm?: () => void;
  onRestart?: () => void;
}

export function ResultsDashboard({
  report,
  isPublicView = false,
  onJumpToSave,
  onBackToForm,
  onRestart,
}: ResultsDashboardProps) {
  const [copiedMd, setCopiedMd] = useState(false);
  const [chartTab, setChartTab] = useState<"levers" | "compare" | "pareto">(
    "levers"
  );
  const { totals, lines, tierSignal, scenarios, includeMeterlineDiscount } =
    report;
  const pctSaved =
    totals.currentMonthlyCost > 0
      ? Math.round(
          (totals.monthlySavingsTotal / totals.currentMonthlyCost) * 100
        )
      : 0;

  async function handleCopyMarkdown() {
    try {
      await navigator.clipboard.writeText(formatReportAsMarkdown(report));
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  }

  const scenarioList = [
    scenarios.conservative,
    scenarios.expected,
    scenarios.aggressive,
  ];

  return (
    <section aria-labelledby="results-heading" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="results-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            Cost Optimization Breakdown
          </h2>
          <p className="text-sm text-muted-foreground">
            Calculated estimates under stated assumptions (Downgrade → Routing →
            Caching → Batch{includeMeterlineDiscount ? " → Meterline 20%" : ""}).
            Validate quality on live traffic before switching.
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs">
            -{pctSaved}% estimated spend
          </Badge>
          {!isPublicView && onBackToForm && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onBackToForm}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Form
            </Button>
          )}
          {!isPublicView && onRestart && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRestart}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyMarkdown}
          >
            {copiedMd ? (
              <>
                <Check className="h-3.5 w-3.5 text-blue-500" />
                Copied Markdown
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Markdown
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </Button>
        </div>
      </div>

      {/* Headline Spend Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-500/50">
          <CardHeader className="pb-2">
            <CardDescription>Current Monthly Spend</CardDescription>
            <CardTitle className="font-mono text-3xl font-bold tabular-nums">
              {formatMoney(totals.currentMonthlyCost)}
              <span className="font-sans text-sm font-normal text-muted-foreground">
                /mo
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Published list token rates across {lines.length} workload{" "}
            {lines.length === 1 ? "line" : "lines"} (verified 2026-12-16).
          </CardContent>
        </Card>

        <Card className="border-blue-500/30 bg-blue-500/5 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500/60">
          <CardHeader className="pb-2">
            <CardDescription className="text-blue-600 dark:text-blue-400">
              Expected Optimized Spend
            </CardDescription>
            <CardTitle className="font-mono text-3xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
              {formatMoney(totals.optimizedMonthlyCost)}
              <span className="font-sans text-sm font-normal opacity-80">
                /mo
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            DIY optimization: {formatMoney(totals.diyOptimizedMonthlyCost)}/mo
            {includeMeterlineDiscount
              ? ` · With Meterline 20%: ${formatMoney(totals.optimizedMonthlyCost)}/mo`
              : " · Meterline 20% excluded"}
          </CardContent>
        </Card>

        <Card className="border-blue-500/40 bg-zinc-950 text-white shadow-[0_0_32px_-12px_rgba(59,130,246,0.5)] transition-all duration-200 hover:-translate-y-0.5">
          <CardHeader className="pb-2">
            <CardDescription className="text-zinc-400">
              Expected Annual Savings
            </CardDescription>
            <CardTitle className="font-mono text-3xl font-bold tabular-nums">
              <span className="text-shine">
                {formatMoney(totals.annualSavingsTotal)}
              </span>
              <span className="font-sans text-sm font-normal text-zinc-400">
                /yr
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-300">
            {formatMoney(totals.monthlySavingsTotal)}/mo total (
            {formatMoney(totals.monthlySavingsDiy)}/mo DIY +{" "}
            {formatMoney(totals.levers.meterlineSavings)}/mo Meterline)
          </CardContent>
        </Card>
      </div>

      {/* 3-Scenario Sensitivity Band */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Savings Sensitivity Scenarios
          </CardTitle>
          <CardDescription>
            Compare conservative execution (no routing or commercial discount) against your configured expected case and an aggressive upper bound.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {scenarioList.map((scenario) => (
            <div
              key={scenario.name}
              className={`rounded-lg border p-3.5 ${
                scenario.name === "Expected"
                  ? "border-blue-500/50 bg-blue-500/10"
                  : "border-border bg-muted/30"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{scenario.name}</span>
                <Badge variant="outline" className="font-mono text-xs">
                  -{scenario.pctSaved}%
                </Badge>
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold tabular-nums">
                {formatMoney(scenario.monthlySavings)}/mo
              </div>
              <div className="text-xs text-muted-foreground">
                New spend: {formatMoney(scenario.optimizedMonthlyCost)}/mo (
                {formatMoney(scenario.annualSavings)}/yr saved)
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {scenario.description}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Conditional Tier Callout */}
      {tierSignal === "high_savings" && (
        <Reveal>
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-blue-500/40 bg-blue-500/10 p-5 md:flex-row md:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <Sparkles className="h-4 w-4 text-blue-500" />
                High-Impact Savings Opportunity (&gt; $1,000/mo)
              </div>
              <p className="text-sm text-muted-foreground">
                Your workload clears {formatMoney(totals.monthlySavingsTotal)}/mo
                in estimated savings. Meterline can deploy the routing gateway
                and apply committed-capacity pricing pending commercial terms.
              </p>
            </div>
            {!isPublicView && onJumpToSave && (
              <Button type="button" onClick={onJumpToSave} className="shrink-0">
                Save Report &amp; Book Meterline Call
              </Button>
            )}
          </div>
        </Reveal>
      )}

      {tierSignal === "already_lean" && (
        <Reveal>
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 md:flex-row md:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-blue-500" />
                Your Stack Is Already Efficient (&lt; $50/mo savings)
              </div>
              <p className="text-sm text-muted-foreground">
                We won&apos;t invent fake savings. You are already close to the
                price floor for your quality tier. Sign up below to get notified
                whenever provider prices drop for your stack.
              </p>
            </div>
            {!isPublicView && onJumpToSave && (
              <Button
                type="button"
                variant="outline"
                onClick={onJumpToSave}
                className="shrink-0"
              >
                Tell Me When Prices Drop
              </Button>
            )}
          </div>
        </Reveal>
      )}

      {/* Interactive Multi-View Charts */}
      <Reveal>
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <TrendingDown className="h-5 w-5 text-blue-500" />
                  {chartTab === "levers"
                    ? "Monthly Savings by Optimization Lever"
                    : chartTab === "compare"
                      ? "Current vs. Optimized Monthly Spend by Line"
                      : "Cost vs. Capability Pareto Frontier (21 Models)"}
                </CardTitle>
                <CardDescription>
                  {chartTab === "levers"
                    ? "Each lever operates strictly on residual spend from the previous step so savings never overlap."
                    : chartTab === "compare"
                      ? "Side-by-side baseline vs. post-optimization spend across each workload line."
                      : "Multi-objective optimization frontier: blue points are Pareto-optimal models (highest capability per dollar)."}
                </CardDescription>
              </div>

              <div className="no-print inline-flex rounded-lg border border-border bg-muted/40 p-1 text-xs">
                {(
                  [
                    { id: "levers", label: "By Lever" },
                    { id: "compare", label: "By Workload" },
                    { id: "pareto", label: "Pareto Frontier" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChartTab(tab.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      chartTab === tab.id
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {chartTab === "levers" && <LeverChart levers={totals.levers} />}
            {chartTab === "compare" && <WorkloadCompareChart lines={lines} />}
            {chartTab === "pareto" && <ParetoChart />}
          </CardContent>
        </Card>
      </Reveal>

      {/* Per-Line Breakdown & Top 3 Model Comparisons */}
      <div className="space-y-4">
        <h3 className="text-xl font-semibold tracking-tight">
          Per-Workload Recommendations &amp; Top 3 Options
        </h3>

        {lines.map((line) => (
          <Reveal key={line.lineId}>
            <Card className="transition-colors hover:border-blue-500/40">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-lg">{line.label}</CardTitle>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-mono text-muted-foreground">
                      {line.currentModel.name} (
                      {formatMoney(line.currentMonthlyCost)}/mo)
                    </span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                      {line.recommendedModel.name} (
                      {formatMoney(line.totalOptimizedMonthlyCost)}/mo)
                    </span>
                    <Badge className="ml-1 bg-blue-600 font-mono text-white hover:bg-blue-600">
                      Save {formatMoney(line.totalMonthlySavings)}/mo
                    </Badge>
                  </div>
                </div>
                <CardDescription>{line.reason}</CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/40 p-3 text-xs sm:grid-cols-5">
                  <div>
                    <span className="text-muted-foreground">Downgrade</span>
                    <div className="font-mono font-semibold">
                      {formatMoney(line.levers.downgradeSavings)}
                    </div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Routing ({line.routingAssumedSplitPct}% assumed)
                    </span>
                    <div className="font-mono font-semibold">
                      {formatMoney(line.levers.routingSavings)}
                    </div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Caching</span>
                    <div className="font-mono font-semibold">
                      {formatMoney(line.levers.cachingSavings)}
                    </div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Batch</span>
                    <div className="font-mono font-semibold">
                      {formatMoney(line.levers.batchSavings)}
                    </div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Meterline 20%{" "}
                      {line.meterlineEnabled ? "(est.)" : "(off)"}
                    </span>
                    <div className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                      {formatMoney(line.levers.meterlineSavings)}
                    </div>
                  </div>
                </div>

                {line.qualityValidationNote && (
                  <div className="flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 p-3 text-xs text-foreground">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" />
                    <span>
                      <strong>Quality validation:</strong>{" "}
                      {line.qualityValidationNote}
                    </span>
                  </div>
                )}

                <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                  <p className="flex items-start gap-1.5">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" />
                    <span>
                      <strong className="text-foreground">Routing:</strong>{" "}
                      {line.routingRationale}
                    </span>
                  </p>
                  <p className="flex items-start gap-1.5">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" />
                    <span>
                      <strong className="text-foreground">Caching:</strong>{" "}
                      {line.cachingNote}
                    </span>
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="py-2 pr-4 font-medium">
                          Top Qualifying Option
                        </th>
                        <th className="py-2 pr-4 font-medium">Tier</th>
                        <th className="py-2 pr-4 font-medium">
                          List Monthly Cost
                        </th>
                        <th className="py-2 pr-4 font-medium">Trade-off</th>
                        <th className="py-2 pr-4 font-medium">Rate Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {line.topThreeOptions.map((opt, idx) => (
                        <tr
                          key={opt.model.id}
                          className="border-b border-border/60 last:border-0"
                        >
                          <td className="py-2.5 pr-4 font-medium">
                            {idx === 0 && (
                              <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-blue-500" />
                            )}
                            {opt.model.name}{" "}
                            <span className="text-xs font-normal text-muted-foreground">
                              ({opt.model.providerLabel})
                            </span>
                          </td>
                          <td className="py-2.5 pr-4 capitalize">
                            <Badge variant="outline">
                              {opt.model.qualityTier}
                            </Badge>
                          </td>
                          <td className="py-2.5 pr-4 font-mono tabular-nums">
                            {formatMoney(opt.monthlyCost)}/mo
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-muted-foreground">
                            {opt.tradeoff}
                          </td>
                          <td className="py-2.5 pr-4 text-xs">
                            <div className="flex items-center gap-1.5">
                              <Badge
                                variant={
                                  opt.model.rateStatus === "verified"
                                    ? "outline"
                                    : "secondary"
                                }
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {opt.model.rateStatus === "verified"
                                  ? "Verified"
                                  : "Est."}
                              </Badge>
                              <a
                                href={opt.model.pricingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-blue-500 hover:underline"
                              >
                                {opt.model.pricingCheckedAt}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
