"use client";

import { useMemo } from "react";
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { computeParetoFrontier, type ParetoPoint } from "@/lib/pareto";

export function ParetoChart() {
  const { optimal, dominated } = useMemo(() => {
    const all = computeParetoFrontier(0.8);
    return {
      optimal: all.filter((p) => p.isParetoOptimal),
      dominated: all.filter((p) => !p.isParetoOptimal),
    };
  }, []);

  return (
    <div className="space-y-2">
      <div
        className="h-72 w-full"
        role="img"
        aria-label="Scatter plot comparing blended cost per million tokens against capability score across all 21 models, highlighting Pareto-optimal models"
      >
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 14, right: 20, left: 4, bottom: 16 }}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#27272a"
              strokeOpacity={0.35}
            />
            <XAxis
              type="number"
              dataKey="blendedCostPer1M"
              name="Blended Cost / 1M"
              tick={{ fontSize: 12, fill: "#71717a" }}
              tickFormatter={(v: number) => `$${v}`}
              tickLine={false}
            />
            <YAxis
              type="number"
              dataKey="intelligenceScore"
              name="Capability Score"
              domain={[10, 70]}
              tick={{ fontSize: 12, fill: "#71717a" }}
              tickLine={false}
            />
            <ZAxis range={[65, 65]} />
            <Tooltip
              cursor={{ strokeDasharray: "3 3", stroke: "#3b82f6" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const pt = payload[0].payload as ParetoPoint;
                return (
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 shadow-lg">
                    <div className="font-semibold text-white">{pt.name}</div>
                    <div className="text-zinc-400">{pt.providerLabel}</div>
                    <div className="mt-1 font-mono">
                      Blended: ${pt.blendedCostPer1M}/1M · Score:{" "}
                      {pt.intelligenceScore}
                    </div>
                    <div
                      className={
                        pt.isParetoOptimal
                          ? "mt-1 font-medium text-blue-400"
                          : "mt-1 text-zinc-400"
                      }
                    >
                      {pt.isParetoOptimal
                        ? "★ Pareto-Optimal Frontier"
                        : "Dominated by cheaper/stronger tier"}
                    </div>
                  </div>
                );
              }}
            />
            <Scatter
              name="Dominated Models"
              data={dominated}
              fill="#71717a"
              fillOpacity={0.6}
            />
            <Scatter
              name="Pareto-Optimal Models"
              data={optimal}
              fill="#3b82f6"
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-500" />
          Pareto-Optimal (best quality per dollar, 80/20 in/out blend)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-zinc-500/70" />
          Dominated models
        </span>
      </div>
    </div>
  );
}
