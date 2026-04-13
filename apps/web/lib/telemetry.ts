import {
  overviewResponseSchema,
  recentEventSchema,
  type EventFilter,
  type OverviewResponse,
  type RecentEvent as SharedRecentEvent,
} from "@telemetry-aio/shared";

import { env } from "./env";

export type RecentEvent = SharedRecentEvent;

export type DashboardData = {
  organizationSlug: string;
  mode: "live" | "demo";
  overview: OverviewResponse;
  events: RecentEvent[];
};

const demoOverview: OverviewResponse = {
  totals: {
    promptTokens: 198320,
    completionTokens: 144220,
    totalTokens: 342540,
    costUsd: 632.18,
    averageLatencyMs: 2180,
    errorCount: 6,
    activeUsers: 4,
    activeSessions: 14,
  },
  points: [
    {
      bucket: "Mon",
      tokens: 42000,
      costUsd: 73.4,
      latencyMsAvg: 1920,
      errors: 0,
    },
    {
      bucket: "Tue",
      tokens: 38800,
      costUsd: 68.2,
      latencyMsAvg: 2100,
      errors: 1,
    },
    {
      bucket: "Wed",
      tokens: 46120,
      costUsd: 81.9,
      latencyMsAvg: 2035,
      errors: 1,
    },
    {
      bucket: "Thu",
      tokens: 54210,
      costUsd: 104.6,
      latencyMsAvg: 2350,
      errors: 2,
    },
    {
      bucket: "Fri",
      tokens: 61100,
      costUsd: 126.3,
      latencyMsAvg: 2215,
      errors: 0,
    },
    {
      bucket: "Sat",
      tokens: 50490,
      costUsd: 93.1,
      latencyMsAvg: 2440,
      errors: 1,
    },
    {
      bucket: "Sun",
      tokens: 39820,
      costUsd: 84.68,
      latencyMsAvg: 2195,
      errors: 1,
    },
  ],
  providers: [
    { provider: "anthropic", events: 108, costUsd: 451.3, totalTokens: 238200 },
    { provider: "openai", events: 36, costUsd: 118.64, totalTokens: 69440 },
    { provider: "google", events: 21, costUsd: 62.24, totalTokens: 34890 },
    { provider: "codeium", events: 42, costUsd: 87.12, totalTokens: 52100 },
  ],
  budgets: [
    {
      projectSlug: "copilot-team",
      monthlyBudgetUsd: 1200,
      currentSpendUsd: 632.18,
      utilizationPercent: 52.68,
    },
    {
      projectSlug: "experiments",
      monthlyBudgetUsd: 400,
      currentSpendUsd: 214.55,
      utilizationPercent: 53.64,
    },
  ],
};

const demoEvents: RecentEvent[] = [
  {
    id: "evt_demo_1",
    provider: "anthropic",
    source: "claude_code_cli",
    model: "claude-3-7-sonnet",
    eventType: "completion",
    userEmail: "mauro@example.com",
    projectSlug: "copilot-team",
    occurredAt: new Date().toISOString(),
    totalTokens: 7234,
    costUsd: 12.84,
    latencyMs: 2140,
    promptPreview:
      "Refactor the telemetry ingestion route to support idempotency.",
    responsePreview:
      "Implemented a deduplicated ingestion flow with traceable session state.",
    errorMessage: null,
    promptFull:
      "Refactor the telemetry ingestion route to support idempotency.",
    responseFull:
      "Implemented a deduplicated ingestion flow with traceable session state.",
    inputTokens: 3110,
    outputTokens: 4124,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    toolNames: ["Read", "Edit"],
    eventCount: 1,
    usageSnapshotCount: 1,
    activitySummary: "1 prompt · 1 model call · 2 tools",
    responseAvailable: true,
    skillName: null,
  },
  {
    id: "evt_demo_2",
    provider: "anthropic",
    source: "claude_code_cli",
    model: "claude-3-7-sonnet",
    eventType: "tool_call",
    userEmail: "ana@example.com",
    projectSlug: "copilot-team",
    occurredAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    totalTokens: 2110,
    costUsd: 3.17,
    latencyMs: 1330,
    promptPreview:
      "Search the repository for provider-specific token normalization logic.",
    responsePreview:
      "Located the normalization code in the ingest service and shared contracts package.",
    errorMessage: null,
    promptFull:
      "Search the repository for provider-specific token normalization logic.",
    responseFull:
      "Located the normalization code in the ingest service and shared contracts package.",
    inputTokens: 2110,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    toolNames: ["Search"],
    eventCount: 1,
    usageSnapshotCount: 1,
    activitySummary: "1 prompt · 1 tool call",
    responseAvailable: true,
    skillName: null,
  },
  {
    id: "evt_demo_3",
    provider: "google",
    source: "provider_api",
    model: "gemini-2.5-pro",
    eventType: "error",
    userEmail: "leo@example.com",
    projectSlug: "experiments",
    occurredAt: new Date(Date.now() - 1000 * 60 * 48).toISOString(),
    totalTokens: 0,
    costUsd: 0,
    latencyMs: 4810,
    promptPreview: "Generate a weekly provider spend summary.",
    responsePreview: "",
    errorMessage: "429 rate limit",
    promptFull: "Generate a weekly provider spend summary.",
    responseFull: "",
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    toolNames: [],
    eventCount: 1,
    usageSnapshotCount: 0,
    activitySummary: "error",
    responseAvailable: false,
    skillName: null,
  },
  {
    id: "evt_demo_4",
    provider: "codeium",
    source: "windsurf_hooks",
    model: "claude-3.5-sonnet",
    eventType: "completion",
    userEmail: "you@example.com",
    projectSlug: "windsurf-personal",
    occurredAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
    totalTokens: 3850,
    costUsd: 6.42,
    latencyMs: 2120,
    promptPreview: "Add Windsurf telemetry support to this project",
    responsePreview:
      "I'll add Windsurf support using Cascade Hooks to capture events in real-time.",
    errorMessage: null,
    promptFull: "Add Windsurf telemetry support to this project",
    responseFull:
      "I'll add Windsurf support using Cascade Hooks to capture events in real-time. This will allow you to monitor your Cascade conversations alongside Claude and other providers.",
    inputTokens: 1650,
    outputTokens: 2200,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    toolNames: ["Edit", "Write"],
    eventCount: 1,
    usageSnapshotCount: 1,
    activitySummary: "1 prompt · 1 model call · 2 tools",
    responseAvailable: true,
    skillName: null,
  },
  {
    id: "evt_demo_5",
    provider: "anthropic",
    source: "claude_code_cli",
    model: "claude-3-7-sonnet",
    eventType: "completion",
    userEmail: "mauro@example.com",
    projectSlug: "copilot-team",
    occurredAt: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    totalTokens: 4320,
    costUsd: 7.62,
    latencyMs: 1890,
    promptPreview: "/commit fix auth middleware session handling",
    responsePreview:
      "Created commit with message: fix auth middleware session handling.",
    errorMessage: null,
    promptFull: "/commit fix auth middleware session handling",
    responseFull:
      "Created commit with message: fix auth middleware session handling.",
    inputTokens: 1820,
    outputTokens: 2500,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    toolNames: ["Bash"],
    eventCount: 1,
    usageSnapshotCount: 1,
    activitySummary: "1 prompt · 1 model call · 1 tool",
    responseAvailable: true,
    skillName: "commit",
  },
];

async function safeFetch<T>(
  input: string,
  schema?: { parse: (value: unknown) => T },
) {
  try {
    const response = await fetch(input, {
      cache: "no-store",
      headers: {
        "content-type": "application/json",
      },
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as unknown;
    return schema ? schema.parse(payload) : (payload as T);
  } catch {
    return null;
  }
}

export async function getDashboardData(
  organizationSlug = "demo-org",
): Promise<DashboardData> {
  const overview = await safeFetch<OverviewResponse>(
    `${env.ingestApiUrl}/api/v1/analytics/overview?organization_slug=${organizationSlug}`,
    overviewResponseSchema,
  );
  const events = await safeFetch<RecentEvent[]>(
    `${env.ingestApiUrl}/api/v1/events?organization_slug=${organizationSlug}&limit=12`,
    { parse: (value) => recentEventSchema.array().parse(value) },
  );

  if (!overview || !events) {
    return {
      organizationSlug,
      mode: "demo",
      overview: demoOverview,
      events: demoEvents,
    };
  }

  return {
    organizationSlug,
    mode: "live",
    overview,
    events,
  };
}

const EVENTS_PAGE_SIZE = 50;

export type EventsPageData = {
  events: RecentEvent[];
  mode: "live" | "demo";
};

export async function getEvents(
  organizationSlug: string,
  filters: EventFilter,
): Promise<EventsPageData> {
  const params = new URLSearchParams();
  params.set("organization_slug", organizationSlug);
  params.set("limit", String(EVENTS_PAGE_SIZE));
  params.set("offset", String((filters.page ?? 0) * EVENTS_PAGE_SIZE));
  if (filters.eventType?.length)
    params.set("event_type", filters.eventType.join(","));
  if (filters.provider?.length)
    params.set("provider", filters.provider.join(","));
  if (filters.source?.length) params.set("source", filters.source.join(","));
  if (filters.userEmail) params.set("user_email", filters.userEmail);
  if (filters.hasError !== undefined)
    params.set("has_error", String(filters.hasError));
  params.set("sort_by", filters.sortBy ?? "date");
  params.set("sort_dir", filters.sortDir ?? "desc");

  const events = await safeFetch<RecentEvent[]>(
    `${env.ingestApiUrl}/api/v1/events?${params.toString()}`,
    { parse: (value) => recentEventSchema.array().parse(value) },
  );

  if (!events) {
    return { events: demoEvents, mode: "demo" };
  }

  return { events, mode: "live" };
}
