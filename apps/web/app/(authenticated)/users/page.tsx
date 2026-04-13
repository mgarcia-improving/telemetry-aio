import { UsersTable } from "@/components/users-table";
import { getUsersUsage } from "@/lib/telemetry";

type UsersPageProps = {
  searchParams?: Promise<{
    org?: string;
  }>;
};

export default async function UsersPage({ searchParams }: UsersPageProps) {
  const params = (await searchParams) ?? {};
  const organizationSlug = params.org ?? "demo-org";

  const data = await getUsersUsage(organizationSlug);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Users</h1>
          <p className="mt-1 text-sm text-slate-500">Per-user usage breakdown across all sessions.</p>
        </div>
        <div className={data.mode === "live"
          ? "rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
          : "rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700"
        }>
          {data.mode === "live" ? "Live" : "Demo data"}
        </div>
      </div>

      <UsersTable users={data.users} />
    </div>
  );
}
