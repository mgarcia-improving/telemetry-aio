"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Copy, Check, Terminal } from "lucide-react";

import { type RecentEvent } from "@/lib/telemetry";
import { cn, copyToClipboard, formatCurrency, formatNumber, formatRelativeTime, formatTokenCount } from "@/lib/utils";

type EventsListProps = {
  events: RecentEvent[];
};

export function EventsList({ events }: EventsListProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-8 py-16 text-center shadow-card">
        <div className="mb-4 rounded-lg bg-slate-100 p-4">
          <Terminal className="h-8 w-8 text-slate-400" />
        </div>
        <p className="text-base font-medium text-slate-700">No events match your filters</p>
        <p className="mt-1 text-sm text-slate-500">Try adjusting the filter criteria or clearing all filters.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
      {/* Header row */}
      <div className="grid grid-cols-[auto,1fr,100px,90px,140px,32px] items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-slate-500">
        <div className="w-[90px]">Type</div>
        <div>Prompt</div>
        <div className="text-right">Tokens</div>
        <div className="text-right">Cost</div>
        <div className="text-right">Time</div>
        <div />
      </div>

      {/* Event rows */}
      <div className="divide-y divide-slate-100">
        {events.map((event) => {
          const isExpanded = expandedIds.has(event.id);
          return (
            <div key={event.id}>
              {/* Collapsed row */}
              <button
                onClick={() => toggleExpand(event.id)}
                className="grid w-full grid-cols-[auto,1fr,100px,90px,140px,32px] items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50"
              >
                <div className="w-[90px]">
                  <EventBadge event={event} />
                </div>
                <p className="truncate text-sm text-slate-700">
                  {event.promptPreview || event.activitySummary || event.eventType}
                </p>
                <p className="text-right text-sm tabular-nums text-slate-600">
                  {formatTokenCount(event.totalTokens)}
                </p>
                <p className="text-right text-sm tabular-nums text-slate-600">
                  {formatCurrency(event.costUsd)}
                </p>
                <p className="text-right text-xs text-slate-400">
                  {formatRelativeTime(new Date(event.occurredAt))}
                </p>
                <div className="flex justify-center">
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  )}
                </div>
              </button>

              {/* Expanded detail */}
              {isExpanded && (
                <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-5">
                  {/* Stats row */}
                  <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <StatBox label="Input Tokens" value={formatNumber(event.inputTokens)} />
                    <StatBox label="Output Tokens" value={formatNumber(event.outputTokens)} />
                    <StatBox label="Cost" value={formatCurrency(event.costUsd)} accent />
                    <StatBox label="Model" value={event.model} />
                  </div>

                  {/* Raw Prompt */}
                  <div className="mb-4">
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-medium uppercase tracking-wide text-slate-500">Raw Prompt</label>
                      {event.promptFull && <CopyButton text={event.promptFull} />}
                    </div>
                    {event.promptFull ? (
                      <div className="max-h-[400px] overflow-y-auto rounded-lg bg-slate-100 p-4 font-mono text-sm leading-relaxed text-slate-800">
                        {event.promptFull}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-slate-200 bg-white p-4 text-sm italic text-slate-400">
                        Prompt not captured for this event
                      </div>
                    )}
                  </div>

                  {/* Raw Response */}
                  <div className="mb-4">
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-medium uppercase tracking-wide text-slate-500">Raw Response</label>
                      {event.responseFull && <CopyButton text={event.responseFull} />}
                    </div>
                    {event.responseFull ? (
                      <div className="max-h-[400px] overflow-y-auto rounded-lg bg-slate-100 p-4 font-mono text-sm leading-relaxed text-slate-800">
                        {event.responseFull}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-slate-200 bg-white p-4 text-sm italic text-slate-400">
                        Response not captured for this event
                      </div>
                    )}
                  </div>

                  {/* Error */}
                  {event.errorMessage && (
                    <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                      {event.errorMessage}
                    </div>
                  )}

                  {/* Secondary info */}
                  <details className="group">
                    <summary className="cursor-pointer text-xs font-medium text-slate-400 hover:text-slate-600">
                      More details
                    </summary>
                    <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                      <MetaItem label="User" value={event.userEmail} />
                      <MetaItem label="Project" value={event.projectSlug} />
                      <MetaItem label="Source" value={formatSource(event.source)} />
                      <MetaItem label="Event Type" value={event.eventType} />
                      {event.cacheReadTokens > 0 && (
                        <MetaItem label="Cache Read" value={formatNumber(event.cacheReadTokens)} />
                      )}
                      {event.cacheCreationTokens > 0 && (
                        <MetaItem label="Cache Create" value={formatNumber(event.cacheCreationTokens)} />
                      )}
                      {event.latencyMs > 0 && (
                        <MetaItem label="Latency" value={`${event.latencyMs.toFixed(0)}ms`} />
                      )}
                      {event.toolNames.length > 0 && (
                        <div className="sm:col-span-2">
                          <p className="text-xs text-slate-400">Tools</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {event.toolNames.map((tool) => (
                              <span key={tool} className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600">
                                {tool}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </details>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EventBadge({ event }: { event: RecentEvent }) {
  const { skillName, eventType, errorMessage } = event;

  if (skillName) {
    return (
      <span className="inline-block rounded-md bg-teal-100 px-2 py-0.5 text-xs font-semibold text-teal-700">
        /{skillName}
      </span>
    );
  }

  if (errorMessage || eventType === "error") {
    return (
      <span className="inline-block rounded-md bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700">
        {eventType.replace("_", " ")}
      </span>
    );
  }

  if (eventType === "prompt" || eventType === "completion" || eventType === "turn") {
    return (
      <span className="inline-block rounded-md bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-700">
        {eventType}
      </span>
    );
  }

  return (
    <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
      {eventType.replace("_", " ")}
    </span>
  );
}

function StatBox({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={cn("mt-1 text-sm font-semibold", accent ? "text-teal-600" : "text-slate-900")}>
        {value}
      </p>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-400 transition hover:bg-slate-200 hover:text-slate-600"
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-0.5 truncate text-sm text-slate-700">{value}</p>
    </div>
  );
}

function formatSource(source: string): string {
  const labels: Record<string, string> = {
    claude_code_otel: "Claude OTEL",
    claude_code_cli: "Claude CLI",
    claude_code_hooks: "Claude Hooks",
    codex_cli: "Codex CLI",
    gemini_cli: "Gemini CLI",
    provider_api: "Provider API",
    jsonl_forwarder: "JSONL Forwarder",
    manual_import: "Manual Import",
  };
  return labels[source] ?? source;
}
