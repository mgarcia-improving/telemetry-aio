import { Bot, Sparkles } from "lucide-react";

import { type OverviewResponse } from "@telemetry-aio/shared";

import { formatCurrency, formatNumber } from "@/lib/utils";

type ProviderBreakdownProps = {
  overview: OverviewResponse;
};

export function ProviderBreakdown({ overview }: ProviderBreakdownProps) {
  return (
    <div className="rounded-[28px] border border-white/10 bg-slate-900/70 p-6 shadow-glow">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Provider mix</h2>
          <p className="text-sm text-slate-300">Compare spend and tokens across connected providers.</p>
        </div>
        <Sparkles className="h-5 w-5 text-teal-300" />
      </div>

      <div className="space-y-4">
        {overview.providers.map((provider) => (
          <div key={provider.provider} className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-2 text-slate-200">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium capitalize text-white">{provider.provider}</p>
                  <p className="text-xs text-slate-400">{formatNumber(provider.events)} events</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-medium text-white">{formatCurrency(provider.costUsd)}</p>
                <p className="text-xs text-slate-400">{formatNumber(provider.totalTokens)} tokens</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
