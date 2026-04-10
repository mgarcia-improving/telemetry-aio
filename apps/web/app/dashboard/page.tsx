import Link from "next/link";
import { ArrowLeft, ArrowRight, Clock3, Coins, TriangleAlert, Users } from "lucide-react";

import { BudgetGrid } from "@/components/budget-grid";
import { DashboardAutoRefresh } from "@/components/dashboard-auto-refresh";
import { LogoMark } from "@/components/logo-mark";
import { ProviderBreakdown } from "@/components/provider-breakdown";
import { RecentEventsTable } from "@/components/recent-events-table";
import { StatCard } from "@/components/stat-card";
import { UsageOverviewChart } from "@/components/usage-overview-chart";
import { getDashboardData } from "@/lib/telemetry";
import { formatCurrency, formatDuration, formatNumber } from "@/lib/utils";

type DashboardPageProps = {
  searchParams?: {
    org?: string;
  };
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const organizationSlug = typeof searchParams?.org === "string" ? searchParams.org : "demo-org";
  const data = await getDashboardData(organizationSlug);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col px-6 py-8 lg:px-10">
      <DashboardAutoRefresh enabled={data.mode === "live"} />
      <header className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <LogoMark />
          <div>
            <p className="text-sm uppercase tracking-[0.28em] text-teal-200">telemetry-aio</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">{organizationSlug} telemetry</h1>
            <p className="mt-2 text-sm text-slate-400">Unified visibility into prompts, responses, spend, latency, and errors across coding agents and provider APIs.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className={data.mode === "live" ? "rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100" : "rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-2 text-sm text-amber-100"}>
            {data.mode === "live" ? "Live ingest service connected" : "Demo data fallback active"}
          </div>
          <Link href="/" className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10">
            <ArrowLeft className="h-4 w-4" />
            Back home
          </Link>
        </div>
      </header>

      <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total spend"
          value={formatCurrency(data.overview.totals.costUsd)}
          hint={`${formatNumber(data.overview.totals.totalTokens)} total tokens`}
          icon={Coins}
          tone="success"
        />
        <StatCard
          title="Average latency"
          value={formatDuration(data.overview.totals.averageLatencyMs)}
          hint={`${formatNumber(data.overview.totals.activeSessions)} live sessions`}
          icon={Clock3}
        />
        <StatCard
          title="Errors"
          value={formatNumber(data.overview.totals.errorCount)}
          hint="Failures across CLI and API events"
          icon={TriangleAlert}
          tone={data.overview.totals.errorCount > 0 ? "warning" : "default"}
        />
        <StatCard
          title="Active users"
          value={formatNumber(data.overview.totals.activeUsers)}
          hint="Users contributing usage in the selected range"
          icon={Users}
        />
      </section>

      <section className="mt-8 grid gap-6 xl:grid-cols-[1.4fr,0.8fr]">
        <UsageOverviewChart overview={data.overview} />
        <ProviderBreakdown overview={data.overview} />
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[0.9fr,1.1fr]">
        <BudgetGrid overview={data.overview} />
        <div>
          <RecentEventsTable events={data.events} />
          <div className="mt-3 flex justify-end">
            <Link
              href={`/dashboard/events?org=${organizationSlug}`}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:border-teal-500/30 hover:bg-teal-500/10"
            >
              View all events
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
