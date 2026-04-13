import { AlertTriangle, Wallet } from "lucide-react";

import { type OverviewResponse } from "@telemetry-aio/shared";

import { formatCurrency } from "@/lib/utils";

type BudgetGridProps = {
  overview: OverviewResponse;
};

export function BudgetGrid({ overview }: BudgetGridProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Budget visibility</h2>
          <p className="text-sm text-slate-500">Monthly project budgets without enforcement, optimized for spend awareness.</p>
        </div>
        <Wallet className="h-5 w-5 text-teal-500" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {overview.budgets.map((budget) => {
          const overThreshold = budget.utilizationPercent >= 80;

          return (
            <div key={budget.projectSlug} className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">{budget.projectSlug}</p>
                  <p className="text-sm text-slate-500">{formatCurrency(budget.currentSpendUsd)} of {formatCurrency(budget.monthlyBudgetUsd)}</p>
                </div>
                {overThreshold ? <AlertTriangle className="h-5 w-5 text-rose-500" /> : null}
              </div>

              <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-200">
                <div
                  className={overThreshold ? "h-full rounded-full bg-rose-500" : "h-full rounded-full bg-teal-500"}
                  style={{ width: `${Math.min(budget.utilizationPercent, 100)}%` }}
                />
              </div>

              <p className="mt-3 text-sm text-slate-700">{budget.utilizationPercent.toFixed(2)}% utilized this month</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
