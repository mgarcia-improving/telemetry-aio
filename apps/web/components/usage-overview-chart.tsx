"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { type OverviewResponse } from "@telemetry-aio/shared";

import { formatCurrency, formatNumber } from "@/lib/utils";

type UsageOverviewChartProps = {
  overview: OverviewResponse;
};

export function UsageOverviewChart({ overview }: UsageOverviewChartProps) {
  return (
    <div className="rounded-[28px] border border-white/10 bg-slate-900/70 p-6 shadow-glow">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Usage over time</h2>
          <p className="text-sm text-slate-300">Tokens and spend across the selected time window.</p>
        </div>
        <div className="rounded-2xl border border-teal-500/20 bg-teal-500/10 px-3 py-2 text-xs font-medium text-teal-100">
          Real-time friendly
        </div>
      </div>

      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={overview.points}>
            <defs>
              <linearGradient id="tokensFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.55} />
                <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="costFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#22c55e" stopOpacity={0.45} />
                <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(148, 163, 184, 0.12)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="bucket" stroke="#94a3b8" tickLine={false} axisLine={false} />
            <YAxis yAxisId="tokens" stroke="#94a3b8" tickLine={false} axisLine={false} tickFormatter={(value) => formatNumber(Number(value))} />
            <YAxis yAxisId="cost" orientation="right" stroke="#94a3b8" tickLine={false} axisLine={false} tickFormatter={(value) => formatCurrency(Number(value))} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#020617",
                border: "1px solid rgba(148, 163, 184, 0.18)",
                borderRadius: 16,
                color: "#e2e8f0",
              }}
              formatter={(value: number, name: string) => {
                if (name === "costUsd") {
                  return [formatCurrency(value), "Spend"];
                }
                return [formatNumber(value), "Tokens"];
              }}
            />
            <Area yAxisId="tokens" type="monotone" dataKey="tokens" stroke="#14b8a6" fill="url(#tokensFill)" strokeWidth={3} />
            <Area yAxisId="cost" type="monotone" dataKey="costUsd" stroke="#22c55e" fill="url(#costFill)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
