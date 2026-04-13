"use client";

import Link from "next/link";
import { Users2 } from "lucide-react";
import type { UserUsageItem } from "@telemetry-aio/shared";
import { formatCurrency, formatRelativeTime, formatTokenCount } from "@/lib/utils";

type UsersTableProps = {
  users: UserUsageItem[];
};

export function UsersTable({ users }: UsersTableProps) {
  if (users.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-8 py-16 text-center shadow-card">
        <div className="mb-4 rounded-lg bg-slate-100 p-4">
          <Users2 className="h-8 w-8 text-slate-400" />
        </div>
        <p className="text-base font-medium text-slate-700">No users found</p>
        <p className="mt-1 text-sm text-slate-500">Users will appear as telemetry events are captured.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
      <table className="w-full">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
            <th className="px-4 py-2.5 text-left">User</th>
            <th className="px-4 py-2.5 text-right">Sessions</th>
            <th className="px-4 py-2.5 text-right">Tokens</th>
            <th className="px-4 py-2.5 text-right">Cost</th>
            <th className="px-4 py-2.5 text-right">Last Active</th>
            <th className="px-4 py-2.5 text-left">Top Models</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {users.map((user) => (
            <tr key={user.userId} className="group transition hover:bg-slate-50">
              <td className="px-4 py-3">
                <Link href={`/events?user_email=${user.email}`} className="group/link">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-50 text-xs font-semibold text-teal-700">
                      {(user.displayName || user.email).charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900 group-hover/link:text-teal-600">
                        {user.displayName || user.email}
                      </p>
                      {user.displayName && (
                        <p className="text-xs text-slate-400">{user.email}</p>
                      )}
                    </div>
                  </div>
                </Link>
              </td>
              <td className="px-4 py-3 text-right text-sm tabular-nums text-slate-600">
                {user.totalSessions}
              </td>
              <td className="px-4 py-3 text-right text-sm tabular-nums text-slate-600">
                {formatTokenCount(user.totalTokens)}
              </td>
              <td className="px-4 py-3 text-right text-sm tabular-nums text-slate-600">
                {formatCurrency(user.totalCost)}
              </td>
              <td className="px-4 py-3 text-right text-xs text-slate-400">
                {formatRelativeTime(new Date(user.lastActive))}
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1">
                  {user.topModels.map((model) => (
                    <span
                      key={model}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                    >
                      {model}
                    </span>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
