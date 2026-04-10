import { AlertCircle, CheckCircle2 } from "lucide-react";

import { type RecentEvent } from "@/lib/telemetry";
import { formatCurrency, formatDuration, formatNumber } from "@/lib/utils";

type RecentEventsTableProps = {
  events: RecentEvent[];
};

export function RecentEventsTable({ events }: RecentEventsTableProps) {
  return (
    <div className="rounded-[28px] border border-white/10 bg-slate-900/70 p-6 shadow-glow">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Recent events</h2>
          <p className="text-sm text-slate-300">Grouped Claude turns, raw provider events, and token breakdowns from the latest activity.</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10">
        <div className="grid grid-cols-[1.2fr,0.8fr,0.8fr,0.7fr,0.6fr] gap-4 bg-white/5 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
          <span>Prompt / response</span>
          <span>User</span>
          <span>Provider</span>
          <span>Usage</span>
          <span>Status</span>
        </div>
        <div className="divide-y divide-white/10">
          {events.map((event) => (
            <div key={event.id} className="grid grid-cols-[1.2fr,0.8fr,0.8fr,0.7fr,0.6fr] gap-4 px-4 py-4 text-sm text-slate-200">
              <div>
                <p className="font-medium text-white">{event.promptPreview || "No prompt captured"}</p>
                <p className="mt-1 text-slate-400">
                  {event.responsePreview || event.errorMessage || (event.responseAvailable ? "No response captured" : event.source === "claude_code_otel" ? "Assistant response text is not included in Claude OTEL logs." : "No response captured")}
                </p>
                <p className="mt-2 text-xs text-slate-500">{event.activitySummary || event.eventType.replaceAll("_", " ")}</p>
                <details className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-xs text-slate-300">
                  <summary className="cursor-pointer font-medium uppercase tracking-wide text-slate-200">View details</summary>
                  <div className="mt-3 space-y-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-500">Full prompt</p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-slate-100">{event.promptFull || "Prompt text was not captured for this event."}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-500">Full response</p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-slate-100">{event.responseFull || (event.source === "claude_code_otel" ? "Claude OTEL does not expose the assistant response body in the events this dashboard currently receives." : "Response text was not captured for this event.")}</p>
                    </div>
                    {event.toolNames.length > 0 ? (
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-slate-500">Tools</p>
                        <p className="mt-1 text-slate-100">{event.toolNames.join(", ")}</p>
                      </div>
                    ) : null}
                  </div>
                </details>
              </div>
              <div>
                <p className="font-medium text-white">{event.userEmail}</p>
                <p className="mt-1 text-slate-400">{event.projectSlug}</p>
              </div>
              <div>
                <p className="font-medium capitalize text-white">{event.provider}</p>
                <p className="mt-1 text-slate-400">{event.model}</p>
              </div>
              <div>
                <p className="font-medium text-white">{formatNumber(event.totalTokens)} tokens</p>
                <p className="mt-1 text-slate-400">{formatCurrency(event.costUsd)} · {formatDuration(event.latencyMs)}</p>
                <p className="mt-2 text-xs text-slate-500">in {formatNumber(event.inputTokens)} · out {formatNumber(event.outputTokens)}</p>
                {event.cacheReadTokens > 0 || event.cacheCreationTokens > 0 ? (
                  <p className="mt-1 text-xs text-slate-500">cache read {formatNumber(event.cacheReadTokens)} · cache create {formatNumber(event.cacheCreationTokens)}</p>
                ) : null}
              </div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-medium capitalize text-white">{event.eventType.replaceAll("_", " ")}</p>
                  {event.skillName ? (
                    <span className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-200">
                      /{event.skillName}
                    </span>
                  ) : null}
                </div>
                  <time className="mt-1 block text-slate-400">{new Date(event.occurredAt).toLocaleString()}</time>
                  <p className="mt-2 text-xs text-slate-500">{event.eventCount} events</p>
                </div>
                {event.errorMessage ? (
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
