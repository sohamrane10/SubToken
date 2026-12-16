import { ImageResponse } from "next/og";
import { getPublicReportBySlug } from "@/lib/reports/repository";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const record = await getPublicReportBySlug(slug);

  const annualSavings = record
    ? formatUsd(record.report.totals.annualSavingsTotal)
    : "$0";
  const currentMonthly = record
    ? formatUsd(record.report.totals.currentMonthlyCost)
    : "$0";
  const optimizedMonthly = record
    ? formatUsd(record.report.totals.optimizedMonthlyCost)
    : "$0";
  const lineCount = record ? record.lines.length : 0;
  const lineLabel = `${lineCount} ${lineCount === 1 ? "Workload Line" : "Workload Lines"}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#09090b",
          color: "#fafafa",
          padding: "56px 64px",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: "28px",
              fontWeight: 700,
              color: "#60a5fa",
            }}
          >
            SubToken · Meterline LLM Cost Optimizer
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "20px",
              color: "#a1a1aa",
              border: "1px solid #27272a",
              borderRadius: "9999px",
              padding: "8px 18px",
            }}
          >
            {lineLabel}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", fontSize: "26px", color: "#a1a1aa" }}>
            Potential Annual LLM Savings
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "96px",
              fontWeight: 800,
              color: "#3b82f6",
              lineHeight: 1,
            }}
          >
            {`${annualSavings} / yr`}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "48px",
            borderTop: "1px solid #27272a",
            paddingTop: "28px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "20px", color: "#a1a1aa" }}>
              Current Monthly Spend
            </span>
            <span style={{ fontSize: "38px", fontWeight: 700 }}>
              {`${currentMonthly}/mo`}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "20px", color: "#a1a1aa" }}>
              Optimized Monthly Spend
            </span>
            <span style={{ fontSize: "38px", fontWeight: 700, color: "#60a5fa" }}>
              {`${optimizedMonthly}/mo`}
            </span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
