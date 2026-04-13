import { Bot, Sparkles } from "lucide-react";

import { type OverviewResponse } from "@telemetry-aio/shared";

import { formatCurrency, formatNumber } from "@/lib/utils";

type ProviderBreakdownProps = {
  overview: OverviewResponse;
};

export function ProviderBreakdown({ overview }: ProviderBreakdownProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Provider mix</h2>
          <p className="text-sm text-slate-500">Compare spend and tokens across connected providers.</p>
        </div>
        <Sparkles className="h-5 w-5 text-teal-500" />
      </div>

      <div className="space-y-4">
        {overview.providers.map((provider) => (
          <div key={provider.provider} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium capitalize text-slate-900">{provider.provider}</p>
                  <p className="text-xs text-slate-500">{formatNumber(provider.events)} events</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-medium text-slate-900">{formatCurrency(provider.costUsd)}</p>
                <p className="text-xs text-slate-500">{formatNumber(provider.totalTokens)} tokens</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
