import { AlertCircle, CheckCircle2 } from "lucide-react";

import { type RecentEvent } from "@/lib/telemetry";
import { formatCurrency, formatDuration, formatNumber } from "@/lib/utils";

type RecentEventsTableProps = {
  events: RecentEvent[];
};

function EventTypeBadge({ eventType, skillName }: { eventType: string; skillName: string | null }) {
  const label = eventType.replaceAll("_", " ");

  if (skillName) {
    return (
      <span className="rounded-md bg-teal-100 px-2 py-0.5 text-[11px] font-medium text-teal-700">
        /{skillName}
      </span>
    );
  }

  if (eventType === "error") {
    return (
      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700">
        {label}
      </span>
    );
  }

  if (eventType === "completion" || eventType === "tool_call") {
    return (
      <span className="rounded-md bg-purple-100 px-2 py-0.5 text-[11px] font-medium text-purple-700">
        {label}
      </span>
    );
  }

  return (
    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
      {label}
    </span>
  );
}

export function RecentEventsTable({ events }: RecentEventsTableProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Recent events</h2>
          <p className="text-sm text-slate-500">Grouped Claude turns, raw provider events, and token breakdowns from the latest activity.</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200">
        <div className="grid grid-cols-[1.2fr,0.8fr,0.8fr,0.7fr,0.6fr] gap-4 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <span>Prompt / response</span>
          <span>User</span>
          <span>Provider</span>
          <span>Usage</span>
          <span>Status</span>
        </div>
        <div className="divide-y divide-slate-200">
          {events.map((event) => (
            <div key={event.id} className="grid grid-cols-[1.2fr,0.8fr,0.8fr,0.7fr,0.6fr] gap-4 px-4 py-4 text-sm text-slate-700">
              <div>
                <p className="font-medium text-slate-900">{event.promptPreview || "No prompt captured"}</p>
                <p className="mt-1 text-slate-500">
                  {event.responsePreview || event.errorMessage || (event.responseAvailable ? "No response captured" : event.source === "claude_code_otel" ? "Assistant response text is not included in Claude OTEL logs." : "No response captured")}
                </p>
                <p className="mt-2 text-xs text-slate-400">{event.activitySummary || event.eventType.replaceAll("_", " ")}</p>
                <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <summary className="cursor-pointer font-medium uppercase tracking-wide text-slate-700">View details</summary>
                  <div className="mt-3 space-y-3 font-mono">
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">Full prompt</p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-slate-900">{event.promptFull || "Prompt text was not captured for this event."}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">Full response</p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-slate-900">{event.responseFull || (event.source === "claude_code_otel" ? "Claude OTEL does not expose the assistant response body in the events this dashboard currently receives." : "Response text was not captured for this event.")}</p>
                    </div>
                    {event.toolNames.length > 0 ? (
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-slate-400">Tools</p>
                        <p className="mt-1 text-slate-900">{event.toolNames.join(", ")}</p>
                      </div>
                    ) : null}
                  </div>
                </details>
              </div>
              <div>
                <p className="font-medium text-slate-900">{event.userEmail}</p>
                <p className="mt-1 text-slate-500">{event.projectSlug}</p>
              </div>
              <div>
                <p className="font-medium capitalize text-slate-900">{event.provider}</p>
                <p className="mt-1 text-slate-500">{event.model}</p>
              </div>
              <div>
                <p className="font-medium text-slate-900">{formatNumber(event.totalTokens)} tokens</p>
                <p className="mt-1 text-slate-500">{formatCurrency(event.costUsd)} · {formatDuration(event.latencyMs)}</p>
                <p className="mt-2 text-xs text-slate-400">in {formatNumber(event.inputTokens)} · out {formatNumber(event.outputTokens)}</p>
                {event.cacheReadTokens > 0 || event.cacheCreationTokens > 0 ? (
                  <p className="mt-1 text-xs text-slate-400">cache read {formatNumber(event.cacheReadTokens)} · cache create {formatNumber(event.cacheCreationTokens)}</p>
                ) : null}
              </div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-medium capitalize text-slate-900">{event.eventType.replaceAll("_", " ")}</p>
                    <EventTypeBadge eventType={event.eventType} skillName={event.skillName} />
                  </div>
                  <time className="mt-1 block text-slate-500">{new Date(event.occurredAt).toLocaleString()}</time>
                  <p className="mt-2 text-xs text-slate-400">{event.eventCount} events</p>
                </div>
                {event.errorMessage ? (
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
