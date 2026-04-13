"use client";

import { useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDownAZ, ArrowUpAZ, SlidersHorizontal } from "lucide-react";

const EVENT_TYPES = [
  { value: "turn", label: "Turn" },
  { value: "prompt", label: "Prompt" },
  { value: "completion", label: "Completion" },
  { value: "tool_call", label: "Tool Call" },
  { value: "tool_result", label: "Tool Result" },
  { value: "usage_snapshot", label: "Usage" },
  { value: "error", label: "Error" },
  { value: "session_start", label: "Session Start" },
  { value: "session_end", label: "Session End" },
] as const;

const PROVIDERS = [
  { value: "anthropic", label: "Anthropic" },
  { value: "openai", label: "OpenAI" },
  { value: "google", label: "Google" },
  { value: "xai", label: "xAI" },
  { value: "moonshot", label: "Moonshot" },
  { value: "glm", label: "GLM" },
  { value: "codeium", label: "Windsurf" },
  { value: "custom", label: "Custom" },
] as const;

const SOURCES = [
  { value: "claude_code_otel", label: "Claude OTEL" },
  { value: "claude_code_cli", label: "Claude CLI" },
  { value: "codex_cli", label: "Codex CLI" },
  { value: "gemini_cli", label: "Gemini CLI" },
  { value: "provider_api", label: "Provider API" },
  { value: "jsonl_forwarder", label: "JSONL Forwarder" },
  { value: "manual_import", label: "Manual Import" },
  { value: "windsurf_hooks", label: "Windsurf Hooks" },
] as const;

const SORT_OPTIONS = [
  { value: "date", label: "Date" },
  { value: "cost", label: "Cost" },
  { value: "tokens", label: "Tokens" },
  { value: "latency", label: "Latency" },
] as const;

const ERROR_FILTERS = [
  { value: "all", label: "All" },
  { value: "errors", label: "Errors" },
  { value: "clean", label: "No errors" },
] as const;

function parseSet(value: string | null): Set<string> {
  if (!value) return new Set();
  return new Set(value.split(",").filter(Boolean));
}

export function EventsFilterBar() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeEventTypes = parseSet(searchParams.get("event_type"));
  const activeProviders = parseSet(searchParams.get("provider"));
  const activeSources = parseSet(searchParams.get("source"));
  const userEmail = searchParams.get("user_email") ?? "";
  const sortBy = searchParams.get("sort_by") ?? "date";
  const sortDir = searchParams.get("sort_dir") ?? "desc";
  const hasError = searchParams.get("has_error");
  const errorFilter =
    hasError === "true" ? "errors" : hasError === "false" ? "clean" : "all";

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") {
          params.delete(key);
        } else {
          params.set(key, value);
        }
      }
      params.delete("page");
      router.replace(`?${params.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const toggleMulti = useCallback(
    (paramKey: string, currentSet: Set<string>, value: string) => {
      const next = new Set(currentSet);
      if (next.has(value)) {
        next.delete(value);
      } else {
        next.add(value);
      }
      updateParams({ [paramKey]: next.size > 0 ? [...next].join(",") : null });
    },
    [updateParams],
  );

  return (
    <div className="rounded-[28px] border border-white/10 bg-slate-900/70 p-5 shadow-glow">
      <div className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-400">
        <SlidersHorizontal className="h-4 w-4" />
        Filters
      </div>

      <div className="space-y-4">
        {/* Event Type */}
        <FilterGroup label="Event type">
          {EVENT_TYPES.map((option) => (
            <Pill
              key={option.value}
              label={option.label}
              active={activeEventTypes.has(option.value)}
              onClick={() =>
                toggleMulti("event_type", activeEventTypes, option.value)
              }
            />
          ))}
        </FilterGroup>

        {/* Provider */}
        <FilterGroup label="Provider">
          {PROVIDERS.map((option) => (
            <Pill
              key={option.value}
              label={option.label}
              active={activeProviders.has(option.value)}
              onClick={() =>
                toggleMulti("provider", activeProviders, option.value)
              }
            />
          ))}
        </FilterGroup>

        {/* Source */}
        <FilterGroup label="Source">
          {SOURCES.map((option) => (
            <Pill
              key={option.value}
              label={option.label}
              active={activeSources.has(option.value)}
              onClick={() => toggleMulti("source", activeSources, option.value)}
            />
          ))}
        </FilterGroup>

        {/* Row: user email, error filter, sort */}
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[200px] flex-1">
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              User email
            </label>
            <input
              type="text"
              value={userEmail}
              onChange={(e) =>
                updateParams({ user_email: e.target.value || null })
              }
              placeholder="Filter by email..."
              className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none transition focus:border-teal-500/40 focus:bg-teal-500/5"
            />
          </div>

          <FilterGroup label="Errors" inline>
            {ERROR_FILTERS.map((option) => (
              <Pill
                key={option.value}
                label={option.label}
                active={errorFilter === option.value}
                onClick={() =>
                  updateParams({
                    has_error:
                      option.value === "errors"
                        ? "true"
                        : option.value === "clean"
                          ? "false"
                          : null,
                  })
                }
              />
            ))}
          </FilterGroup>

          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Sort by
            </label>
            <div className="flex items-center gap-1.5">
              <div className="flex rounded-xl border border-white/10 bg-white/5">
                {SORT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => updateParams({ sort_by: option.value })}
                    className={`px-3 py-2 text-xs font-medium transition ${
                      sortBy === option.value
                        ? "bg-teal-500/15 text-teal-200"
                        : "text-slate-400 hover:text-white"
                    } ${option.value === "date" ? "rounded-l-xl" : ""} ${option.value === "latency" ? "rounded-r-xl" : ""}`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <button
                onClick={() =>
                  updateParams({
                    sort_dir: sortDir === "desc" ? "asc" : "desc",
                  })
                }
                className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-400 transition hover:text-white"
                title={sortDir === "desc" ? "Descending" : "Ascending"}
              >
                {sortDir === "desc" ? (
                  <ArrowDownAZ className="h-4 w-4" />
                ) : (
                  <ArrowUpAZ className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FilterGroup({
  label,
  children,
  inline,
}: {
  label: string;
  children: React.ReactNode;
  inline?: boolean;
}) {
  return (
    <div className={inline ? "" : ""}>
      <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Pill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-2xl border px-3 py-1.5 text-xs font-medium transition ${
        active
          ? "border-teal-500/40 bg-teal-500/15 text-teal-200 shadow-sm shadow-teal-500/10"
          : "border-white/10 bg-white/5 text-slate-400 hover:border-white/20 hover:text-slate-200"
      }`}
    >
      {label}
    </button>
  );
}
