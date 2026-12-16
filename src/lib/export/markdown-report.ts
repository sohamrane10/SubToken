import { formatMoney } from "@/lib/format";
import type { PortfolioCostReport } from "@/types/workload";

export function formatReportAsMarkdown(report: PortfolioCostReport): string {
  const { totals, lines } = report;
  const pct =
    totals.currentMonthlyCost > 0
      ? Math.round((totals.monthlySavingsTotal / totals.currentMonthlyCost) * 100)
      : 0;

  const header = [
    "## SubToken LLM Cost Optimization Summary",
    "",
    `- **Current Monthly Spend:** ${formatMoney(totals.currentMonthlyCost)}/mo`,
    `- **Optimized Monthly Spend (Expected):** ${formatMoney(totals.optimizedMonthlyCost)}/mo (-${pct}%)`,
    `- **Potential Annual Savings (Expected):** **${formatMoney(totals.annualSavingsTotal)}/yr** (${formatMoney(totals.monthlySavingsDiy)}/mo DIY + ${formatMoney(totals.levers.meterlineSavings)}/mo Meterline)`,
    `- **Scenario Range:** Conservative ${formatMoney(report.scenarios.conservative.monthlySavings)}/mo (${report.scenarios.conservative.pctSaved}%) | Expected ${formatMoney(report.scenarios.expected.monthlySavings)}/mo (${report.scenarios.expected.pctSaved}%) | Aggressive ${formatMoney(report.scenarios.aggressive.monthlySavings)}/mo (${report.scenarios.aggressive.pctSaved}%)`,
    "",
    "### Per-Workload Recommendations",
    "| Workload | Current | Recommended | Monthly Savings | Why |",
    "| :--- | :--- | :--- | :--- | :--- |",
  ];

  const rows = lines.map(
    (line) =>
      `| ${line.label} | ${line.currentModel.name} (${formatMoney(line.currentMonthlyCost)}/mo) | ${line.recommendedModel.name} (${formatMoney(line.totalOptimizedMonthlyCost)}/mo) | **${formatMoney(line.totalMonthlySavings)}/mo** | ${line.reason} |`
  );

  return [...header, ...rows].join("\n");
}
