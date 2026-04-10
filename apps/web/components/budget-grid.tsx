import { AlertTriangle, Wallet } from "lucide-react";

import { type OverviewResponse } from "@telemetry-aio/shared";

import { formatCurrency } from "@/lib/utils";

type BudgetGridProps = {
  overview: OverviewResponse;
};

export function BudgetGrid({ overview }: BudgetGridProps) {
  return (
    <div className="rounded-[28px] border border-white/10 bg-slate-900/70 p-6 shadow-glow">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Budget visibility</h2>
          <p className="text-sm text-slate-300">Monthly project budgets without enforcement, optimized for spend awareness.</p>
        </div>
        <Wallet className="h-5 w-5 text-emerald-300" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {overview.budgets.map((budget) => {
          const overThreshold = budget.utilizationPercent >= 80;

          return (
            <div key={budget.projectSlug} className="rounded-2xl border border-white/10 bg-slate-950/60 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-white">{budget.projectSlug}</p>
                  <p className="text-sm text-slate-400">{formatCurrency(budget.currentSpendUsd)} of {formatCurrency(budget.monthlyBudgetUsd)}</p>
                </div>
                {overThreshold ? <AlertTriangle className="h-5 w-5 text-amber-300" /> : null}
              </div>

              <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10">
                <div
                  className={overThreshold ? "h-full rounded-full bg-amber-400" : "h-full rounded-full bg-emerald-400"}
                  style={{ width: `${Math.min(budget.utilizationPercent, 100)}%` }}
                />
              </div>

              <p className="mt-3 text-sm text-slate-300">{budget.utilizationPercent.toFixed(2)}% utilized this month</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
