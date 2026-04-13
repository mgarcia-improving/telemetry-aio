import { Suspense } from "react";

import { EventsFilterBar } from "@/components/events-filter-bar";
import { EventsList } from "@/components/events-list";
import { EventsPagination } from "@/components/events-pagination";
import { getEvents } from "@/lib/telemetry";
import type { EventFilter } from "@telemetry-aio/shared";

type SearchParams = {
  org?: string;
  event_type?: string;
  provider?: string;
  source?: string;
  user_email?: string;
  session_id?: string;
  has_error?: string;
  sort_by?: string;
  sort_dir?: string;
  page?: string;
};

type EventsPageProps = {
  searchParams?: Promise<SearchParams>;
};

export default async function EventsPage({ searchParams }: EventsPageProps) {
  const params: SearchParams = (await searchParams) ?? {};
  const organizationSlug = typeof params.org === "string" ? params.org : "demo-org";

  const filters: EventFilter = {
    eventType: params?.event_type?.split(",").filter(Boolean),
    provider: params?.provider?.split(",").filter(Boolean) as EventFilter["provider"],
    source: params?.source?.split(",").filter(Boolean) as EventFilter["source"],
    userEmail: params?.user_email || undefined,
    hasError: params?.has_error === "true" ? true : params?.has_error === "false" ? false : undefined,
    sortBy: (params?.sort_by as EventFilter["sortBy"]) ?? "date",
    sortDir: (params?.sort_dir as EventFilter["sortDir"]) ?? "desc",
    page: Number(params?.page ?? "0"),
  };

  const data = await getEvents(organizationSlug, filters);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Events</h1>
          <p className="mt-1 text-sm text-slate-500">Browse, filter, and inspect all telemetry events.</p>
        </div>
        <div className={data.mode === "live"
          ? "rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
          : "rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700"
        }>
          {data.mode === "live" ? "Live" : "Demo data"}
        </div>
      </div>

      <Suspense>
        <EventsFilterBar />
      </Suspense>

      <EventsList events={data.events} />

      <Suspense>
        <EventsPagination eventCount={data.events.length} pageSize={50} />
      </Suspense>
    </div>
  );
}
