"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, MessageSquare } from "lucide-react";
import Link from "next/link";

import type { SessionListItem } from "@telemetry-aio/shared";
import { cn, formatCurrency, formatRelativeTime, formatTokenCount } from "@/lib/utils";

type SessionsListProps = {
  sessions: SessionListItem[];
  organizationSlug: string;
};

export function SessionsList({ sessions, organizationSlug }: SessionsListProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-8 py-16 text-center shadow-card">
        <div className="mb-4 rounded-lg bg-slate-100 p-4">
          <MessageSquare className="h-8 w-8 text-slate-400" />
        </div>
        <p className="text-base font-medium text-slate-700">No sessions found</p>
        <p className="mt-1 text-sm text-slate-500">Sessions will appear as telemetry events are captured.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
      <div className="grid grid-cols-[1fr,120px,80px,100px,90px,32px] items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-slate-500">
        <div>User / Model</div>
        <div className="text-right">Duration</div>
        <div className="text-right">Events</div>
        <div className="text-right">Tokens</div>
        <div className="text-right">Cost</div>
        <div />
      </div>

      <div className="divide-y divide-slate-100">
        {sessions.map((session) => {
          const isExpanded = expandedIds.has(session.sessionId);
          return (
            <div key={session.sessionId}>
              <button
                onClick={() => toggleExpand(session.sessionId)}
                className="grid w-full grid-cols-[1fr,120px,80px,100px,90px,32px] items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-50 text-xs font-semibold text-teal-700">
                      {(session.userDisplayName || session.userEmail).charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {session.userDisplayName || session.userEmail}
                      </p>
                      <p className="truncate text-xs text-slate-400">
                        {session.model} &middot; {session.projectSlug}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-right text-sm tabular-nums text-slate-600">
                  {formatDuration(session.durationSeconds)}
                </p>
                <p className="text-right text-sm tabular-nums text-slate-600">
                  {session.eventCount}
                </p>
                <p className="text-right text-sm tabular-nums text-slate-600">
                  {formatTokenCount(session.totalTokens)}
                </p>
                <p className="text-right text-sm tabular-nums text-slate-600">
                  {formatCurrency(session.totalCost)}
                </p>
                <div className="flex justify-center">
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-4">
                  <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                      <p className="text-xs text-slate-400">User</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">{session.userEmail}</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                      <p className="text-xs text-slate-400">Source</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">{session.source}</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                      <p className="text-xs text-slate-400">Started</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {formatRelativeTime(new Date(session.startedAt))}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                      <p className="text-xs text-slate-400">Status</p>
                      <p className={cn("mt-1 text-sm font-medium", session.endedAt ? "text-slate-500" : "text-emerald-600")}>
                        {session.endedAt ? "Ended" : "Active"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <Link
                      href={`/events?org=${organizationSlug}&session_id=${session.sessionExternalId}`}
                      className="text-xs font-medium text-teal-600 hover:text-teal-700"
                    >
                      View session events &rarr;
                    </Link>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}
