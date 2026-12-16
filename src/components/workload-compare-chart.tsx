"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { LineCostBreakdown } from "@/types/workload";

interface WorkloadCompareChartProps {
  lines: LineCostBreakdown[];
}

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

export function WorkloadCompareChart({ lines }: WorkloadCompareChartProps) {
  const data = lines.map((line) => ({
    name:
      line.label.length > 18 ? `${line.label.slice(0, 16)}…` : line.label,
    Current: Number(line.currentMonthlyCost.toFixed(2)),
    Optimized: Number(line.totalOptimizedMonthlyCost.toFixed(2)),
  }));

  return (
    <div
      className="h-72 w-full"
      role="img"
      aria-label="Grouped bar chart comparing current monthly cost versus optimized monthly cost per workload line"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 12, right: 16, left: 4, bottom: 16 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#27272a"
            strokeOpacity={0.35}
          />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12, fill: "#71717a" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 12, fill: "#71717a" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(val: number) => `$${val}`}
          />
          <Tooltip
            formatter={(val) => formatUsd(Number(val ?? 0))}
            cursor={{ fill: "rgba(59, 130, 246, 0.08)" }}
            contentStyle={{
              borderRadius: "0.5rem",
              border: "1px solid #27272a",
              backgroundColor: "#09090b",
              color: "#fafafa",
              fontSize: "0.875rem",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="Current"
            fill="#52525b"
            radius={[6, 6, 0, 0]}
            maxBarSize={44}
          />
          <Bar
            dataKey="Optimized"
            fill="#3b82f6"
            radius={[6, 6, 0, 0]}
            maxBarSize={44}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
