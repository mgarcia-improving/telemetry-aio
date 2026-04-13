"use client";

import { AlertCircle, CheckCircle2, Info, Terminal, Zap } from "lucide-react";

import { type RecentEvent } from "@/lib/telemetry";
import { formatCurrency, formatDuration, formatNumber } from "@/lib/utils";

type EventsListProps = {
  events: RecentEvent[];
};

export function EventsList({ events }: EventsListProps) {
  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[28px] border border-white/10 bg-slate-900/70 px-8 py-16 text-center shadow-glow">
        <div className="mb-4 rounded-2xl border border-white/10 bg-white/5 p-4">
          <Terminal className="h-8 w-8 text-slate-500" />
        </div>
        <p className="text-lg font-medium text-slate-300">
          No events match your filters
        </p>
        <p className="mt-2 text-sm text-slate-500">
          Try adjusting the filter criteria or clearing all filters.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {events.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </div>
  );
}

function EventCard({ event }: { event: RecentEvent }) {
  const isOtel = event.source === "claude_code_otel";
  const hasPrompt = Boolean(event.promptFull);
  const hasResponse = Boolean(event.responseFull);

  return (
    <div className="group rounded-[28px] border border-white/10 bg-slate-900/70 p-5 shadow-glow transition hover:border-white/15">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <EventTypeBadge
          type={event.eventType}
          hasError={Boolean(event.errorMessage)}
        />
        {event.skillName ? <SkillBadge name={event.skillName} /> : null}
        <span className="text-sm font-medium capitalize text-white">
          {event.provider}
        </span>
        <span className="text-sm text-slate-500">/</span>
        <span className="text-sm text-slate-400">{event.model}</span>
        <div className="ml-auto flex items-center gap-2">
          <time className="text-xs text-slate-500">
            {new Date(event.occurredAt).toLocaleString()}
          </time>
          {event.errorMessage ? (
            <AlertCircle className="h-4 w-4 text-rose-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          )}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr,280px]">
        {/* Main content: Prompt & Response */}
        <div className="space-y-3">
          {/* Prompt block */}
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Prompt
            </label>
            {hasPrompt ? (
              <div className="rounded-2xl border border-white/5 bg-slate-950/60 p-4">
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-100">
                  {event.promptFull}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-slate-950/30 p-4">
                <p className="text-sm italic text-slate-600">
                  Prompt not captured for this event
                </p>
              </div>
            )}
          </div>

          {/* Response block */}
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Response
            </label>
            {hasResponse ? (
              <div className="rounded-2xl border border-white/5 bg-slate-950/60 p-4">
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-100">
                  {event.responseFull}
                </p>
              </div>
            ) : isOtel && !event.responseAvailable ? (
              <div className="flex items-start gap-2 rounded-2xl border border-dashed border-white/10 bg-slate-950/30 p-4">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
                <p className="text-sm text-slate-600">
                  Response not available &mdash; OTEL source does not include
                  response text
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-slate-950/30 p-4">
                <p className="text-sm italic text-slate-600">
                  Response not captured for this event
                </p>
              </div>
            )}
          </div>

          {/* Error message */}
          {event.errorMessage ? (
            <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-3">
              <p className="text-sm text-rose-300">{event.errorMessage}</p>
            </div>
          ) : null}

          {/* Activity summary */}
          {event.activitySummary ? (
            <p className="text-xs text-slate-500">
              {event.activitySummary} &middot; {event.eventCount}{" "}
              {event.eventCount === 1 ? "event" : "events"}
            </p>
          ) : null}
        </div>

        {/* Sidebar: metadata */}
        <div className="space-y-4 rounded-2xl border border-white/5 bg-white/[0.02] p-4">
          <MetaRow label="User" value={event.userEmail} />
          <MetaRow label="Project" value={event.projectSlug} />
          <MetaRow label="Source" value={formatSource(event.source)} />

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Tokens
            </label>
            <p className="text-sm font-medium text-white">
              {formatNumber(event.totalTokens)} total
            </p>
            <div className="mt-1 space-y-0.5 text-xs text-slate-400">
              <p>
                In: {formatNumber(event.inputTokens)} &middot; Out:{" "}
                {formatNumber(event.outputTokens)}
              </p>
              {event.cacheReadTokens > 0 || event.cacheCreationTokens > 0 ? (
                <p>
                  Cache read: {formatNumber(event.cacheReadTokens)} &middot;
                  Cache create: {formatNumber(event.cacheCreationTokens)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex gap-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Cost
              </label>
              <p className="text-sm font-medium text-white">
                {formatCurrency(event.costUsd)}
              </p>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Latency
              </label>
              <p className="text-sm font-medium text-white">
                {formatDuration(event.latencyMs)}
              </p>
            </div>
          </div>

          {/* Tool tags */}
          {event.toolNames.length > 0 ? (
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Tools
              </label>
              <div className="flex flex-wrap gap-1">
                {event.toolNames.map((tool) => (
                  <span
                    key={tool}
                    className="rounded-xl border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-medium text-slate-300"
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function EventTypeBadge({
  type,
  hasError,
}: {
  type: string;
  hasError: boolean;
}) {
  const colors = hasError
    ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
    : type === "turn"
      ? "border-teal-500/30 bg-teal-500/10 text-teal-300"
      : type === "error"
        ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
        : "border-slate-500/30 bg-slate-500/10 text-slate-300";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${colors}`}
    >
      <Zap className="h-3 w-3" />
      {type.replaceAll("_", " ")}
    </span>
  );
}

function SkillBadge({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200">
      /{name}
    </span>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <label className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      <p className="truncate text-sm text-white">{value}</p>
    </div>
  );
}

function formatSource(source: string): string {
  const labels: Record<string, string> = {
    claude_code_otel: "Claude OTEL",
    claude_code_cli: "Claude CLI",
    codex_cli: "Codex CLI",
    gemini_cli: "Gemini CLI",
    provider_api: "Provider API",
    jsonl_forwarder: "JSONL Forwarder",
    manual_import: "Manual Import",
    windsurf_hooks: "Windsurf Hooks",
  };
  return labels[source] ?? source;
}
