import { Clock3, Coins, TriangleAlert, Users } from "lucide-react";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { BudgetGrid } from "@/components/budget-grid";
import { DashboardAutoRefresh } from "@/components/dashboard-auto-refresh";
import { ProviderBreakdown } from "@/components/provider-breakdown";
import { RecentEventsTable } from "@/components/recent-events-table";
import { StatCard } from "@/components/stat-card";
import { UsageOverviewChart } from "@/components/usage-overview-chart";
import { getDashboardData } from "@/lib/telemetry";
import { formatCurrency, formatDuration, formatNumber } from "@/lib/utils";

type DashboardPageProps = {
  searchParams?: Promise<{
    org?: string;
  }>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const params = await searchParams;
  const organizationSlug = params?.org ?? "demo-org";
  const { mode, overview, events } = await getDashboardData(organizationSlug);

  const { totals } = overview;

  return (
    <>
      <DashboardAutoRefresh enabled={mode === "live"} />

      <header className="mb-8 flex items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <span
          className={
            mode === "live"
              ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
              : "rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
          }
        >
          {mode === "live" ? "Live" : "Demo"}
        </span>
      </header>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total spend"
          value={formatCurrency(totals.costUsd)}
          hint={`${formatNumber(totals.totalTokens)} tokens across all providers`}
          icon={Coins}
        />
        <StatCard
          title="Average latency"
          value={formatDuration(totals.averageLatencyMs)}
          hint="Mean response time this period"
          icon={Clock3}
        />
        <StatCard
          title="Errors"
          value={String(totals.errorCount)}
          hint="Failed requests this period"
          icon={TriangleAlert}
          tone={totals.errorCount > 0 ? "danger" : "default"}
        />
        <StatCard
          title="Active users"
          value={String(totals.activeUsers)}
          hint={`${totals.activeSessions} active sessions`}
          icon={Users}
        />
      </div>

      {/* Usage chart + provider breakdown */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <UsageOverviewChart overview={overview} />
        </div>
        <ProviderBreakdown overview={overview} />
      </div>

      {/* Budget grid */}
      <div className="mt-6">
        <BudgetGrid overview={overview} />
      </div>

      {/* Recent events */}
      <div className="mt-6">
        <RecentEventsTable events={events} />
      </div>

      {/* View all events link */}
      <div className="mt-4 flex justify-end">
        <Link
          href={`/events?org=${organizationSlug}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
        >
          View all events
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </>
  );
}
