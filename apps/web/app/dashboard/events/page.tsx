import Link from "next/link";
import { ArrowLeft, Activity } from "lucide-react";
import { Suspense } from "react";

import { EventsFilterBar } from "@/components/events-filter-bar";
import { EventsList } from "@/components/events-list";
import { EventsPagination } from "@/components/events-pagination";
import { LogoMark } from "@/components/logo-mark";
import { getEvents } from "@/lib/telemetry";
import type { EventFilter } from "@telemetry-aio/shared";

type EventsPageProps = {
  searchParams?: {
    org?: string;
    event_type?: string;
    provider?: string;
    source?: string;
    user_email?: string;
    has_error?: string;
    sort_by?: string;
    sort_dir?: string;
    page?: string;
  };
};

export default async function EventsPage({ searchParams }: EventsPageProps) {
  const organizationSlug = typeof searchParams?.org === "string" ? searchParams.org : "demo-org";

  const filters: EventFilter = {
    eventType: searchParams?.event_type?.split(",").filter(Boolean),
    provider: searchParams?.provider?.split(",").filter(Boolean) as EventFilter["provider"],
    source: searchParams?.source?.split(",").filter(Boolean) as EventFilter["source"],
    userEmail: searchParams?.user_email || undefined,
    hasError: searchParams?.has_error === "true" ? true : searchParams?.has_error === "false" ? false : undefined,
    sortBy: (searchParams?.sort_by as EventFilter["sortBy"]) ?? "date",
    sortDir: (searchParams?.sort_dir as EventFilter["sortDir"]) ?? "desc",
    page: Number(searchParams?.page ?? "0"),
  };

  const data = await getEvents(organizationSlug, filters);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col px-6 py-8 lg:px-10">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <LogoMark />
          <div>
            <p className="text-sm uppercase tracking-[0.28em] text-teal-200">telemetry-aio</p>
            <h1 className="mt-2 flex items-center gap-3 text-3xl font-semibold tracking-tight text-white">
              <Activity className="h-7 w-7 text-teal-400" />
              Events
            </h1>
            <p className="mt-2 text-sm text-slate-400">Browse, filter, and inspect all telemetry events with full prompt and response text.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className={data.mode === "live" ? "rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100" : "rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-2 text-sm text-amber-100"}>
            {data.mode === "live" ? "Live" : "Demo data"}
          </div>
          <Link href={`/dashboard?org=${organizationSlug}`} className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10">
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>
        </div>
      </header>

      <section className="mt-8">
        <Suspense>
          <EventsFilterBar />
        </Suspense>
      </section>

      <section className="mt-6">
        <EventsList events={data.events} />
      </section>

      <section className="mt-6">
        <Suspense>
          <EventsPagination eventCount={data.events.length} pageSize={50} />
        </Suspense>
      </section>
    </main>
  );
}
