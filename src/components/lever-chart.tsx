"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface LeverChartProps {
  levers: {
    downgradeSavings: number;
    routingSavings: number;
    cachingSavings: number;
    batchSavings: number;
    meterlineSavings: number;
  };
}

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

export function LeverChart({ levers }: LeverChartProps) {
  const data = [
    {
      name: "Downgrade",
      savings: Number(levers.downgradeSavings.toFixed(2)),
      color: "#1d4ed8",
    },
    {
      name: "Routing",
      savings: Number(levers.routingSavings.toFixed(2)),
      color: "#2563eb",
    },
    {
      name: "Caching",
      savings: Number(levers.cachingSavings.toFixed(2)),
      color: "#3b82f6",
    },
    {
      name: "Batch API",
      savings: Number(levers.batchSavings.toFixed(2)),
      color: "#60a5fa",
    },
    {
      name: "Meterline 20%",
      savings: Number(levers.meterlineSavings.toFixed(2)),
      color: "#93c5fd",
    },
  ];

  return (
    <div
      className="h-72 w-full"
      role="img"
      aria-label="Bar chart showing monthly dollar savings contributed by each optimization lever"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 12, right: 16, left: 4, bottom: 16 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#27272a" strokeOpacity={0.35} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12, fill: "#71717a" }}
            tickLine={false}
            axisLine={{ stroke: "#3f3f46", strokeOpacity: 0.4 }}
          />
          <YAxis
            tick={{ fontSize: 12, fill: "#71717a" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(val: number) => `$${val}`}
          />
          <Tooltip
            formatter={(val) => [formatUsd(Number(val ?? 0)), "Monthly Savings"]}
            cursor={{ fill: "rgba(59, 130, 246, 0.08)" }}
            contentStyle={{
              borderRadius: "0.5rem",
              border: "1px solid #27272a",
              backgroundColor: "#09090b",
              color: "#fafafa",
              fontSize: "0.875rem",
            }}
          />
          <Bar dataKey="savings" radius={[6, 6, 0, 0]} maxBarSize={56}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
