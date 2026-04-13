import { SessionsList } from "@/components/sessions-list";
import { getSessions } from "@/lib/telemetry";

type SessionsPageProps = {
  searchParams?: Promise<{
    org?: string;
    user_email?: string;
  }>;
};

export default async function SessionsPage({ searchParams }: SessionsPageProps) {
  const params = (await searchParams) ?? {};
  const organizationSlug = params.org ?? "demo-org";

  const data = await getSessions(organizationSlug, {
    userEmail: params.user_email,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Sessions</h1>
          <p className="mt-1 text-sm text-slate-500">Grouped conversations with aggregated usage.</p>
        </div>
        <div className={data.mode === "live"
          ? "rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
          : "rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700"
        }>
          {data.mode === "live" ? "Live" : "Demo data"}
        </div>
      </div>

      <SessionsList sessions={data.sessions} organizationSlug={organizationSlug} />
    </div>
  );
}
