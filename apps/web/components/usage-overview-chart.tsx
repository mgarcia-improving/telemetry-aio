"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { type OverviewResponse } from "@telemetry-aio/shared";

import { formatCurrency, formatNumber } from "@/lib/utils";

type UsageOverviewChartProps = {
  overview: OverviewResponse;
};

export function UsageOverviewChart({ overview }: UsageOverviewChartProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Usage over time</h2>
          <p className="text-sm text-slate-500">Tokens and spend across the selected time window.</p>
        </div>
        <div className="rounded-xl border border-teal-500/20 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-700">
          Real-time friendly
        </div>
      </div>

      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={overview.points}>
            <defs>
              <linearGradient id="tokensFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="costFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#22c55e" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#22c55e" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="bucket" stroke="#94a3b8" tickLine={false} axisLine={false} />
            <YAxis yAxisId="tokens" stroke="#94a3b8" tickLine={false} axisLine={false} tickFormatter={(value) => formatNumber(Number(value))} />
            <YAxis yAxisId="cost" orientation="right" stroke="#94a3b8" tickLine={false} axisLine={false} tickFormatter={(value) => formatCurrency(Number(value))} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: 12,
                color: "#334155",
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
