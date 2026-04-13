import { z } from "zod";

export const providerSchema = z.enum([
  "anthropic",
  "openai",
  "google",
  "xai",
  "moonshot",
  "glm",
  "codeium",
  "custom",
]);

export const sourceSchema = z.enum([
  "claude_code_cli",
  "claude_code_otel",
  "codex_cli",
  "gemini_cli",
  "provider_api",
  "jsonl_forwarder",
  "manual_import",
  "windsurf_hooks",
]);

export const eventTypeSchema = z.enum([
  "prompt",
  "completion",
  "tool_call",
  "tool_result",
  "session_start",
  "session_end",
  "error",
  "usage_snapshot",
]);

export const telemetryEventSchema = z.object({
  externalId: z.string().optional(),
  organizationSlug: z.string().min(1),
  projectSlug: z.string().min(1),
  provider: providerSchema,
  source: sourceSchema,
  eventType: eventTypeSchema,
  model: z.string().min(1),
  sessionId: z.string().min(1),
  traceId: z.string().optional(),
  userEmail: z.string().email(),
  userDisplayName: z.string().optional(),
  prompt: z.string().optional(),
  response: z.string().optional(),
  promptTokens: z.number().int().nonnegative().optional(),
  completionTokens: z.number().int().nonnegative().optional(),
  totalTokens: z.number().int().nonnegative().optional(),
  costUsd: z.number().nonnegative().optional(),
  latencyMs: z.number().nonnegative().optional(),
  errorMessage: z.string().optional(),
  metadata: z.record(z.string(), z.any()).default({}),
  toolName: z.string().optional(),
  toolInput: z.string().optional(),
  toolOutput: z.string().optional(),
  occurredAt: z.string().datetime(),
  receivedAt: z.string().datetime().optional(),
  rawPayload: z.record(z.string(), z.any()).default({}),
});

export const overviewPointSchema = z.object({
  bucket: z.string(),
  tokens: z.number(),
  costUsd: z.number(),
  latencyMsAvg: z.number(),
  errors: z.number(),
});

export const recentEventSchema = z.object({
  id: z.string(),
  provider: providerSchema,
  source: z.string(),
  model: z.string(),
  eventType: z.string(),
  userEmail: z.string().email(),
  projectSlug: z.string(),
  occurredAt: z.string().datetime(),
  totalTokens: z.number(),
  costUsd: z.number(),
  latencyMs: z.number(),
  promptPreview: z.string(),
  responsePreview: z.string(),
  errorMessage: z.string().nullable(),
  promptFull: z.string().default(""),
  responseFull: z.string().default(""),
  inputTokens: z.number().default(0),
  outputTokens: z.number().default(0),
  cacheReadTokens: z.number().default(0),
  cacheCreationTokens: z.number().default(0),
  toolNames: z.array(z.string()).default([]),
  eventCount: z.number().default(1),
  usageSnapshotCount: z.number().default(0),
  activitySummary: z.string().default(""),
  responseAvailable: z.boolean().default(false),
  skillName: z.string().nullable().default(null),
});

export const overviewResponseSchema = z.object({
  totals: z.object({
    promptTokens: z.number(),
    completionTokens: z.number(),
    totalTokens: z.number(),
    costUsd: z.number(),
    averageLatencyMs: z.number(),
    errorCount: z.number(),
    activeUsers: z.number(),
    activeSessions: z.number(),
  }),
  points: z.array(overviewPointSchema),
  providers: z.array(
    z.object({
      provider: providerSchema,
      events: z.number(),
      costUsd: z.number(),
      totalTokens: z.number(),
    }),
  ),
  budgets: z.array(
    z.object({
      projectSlug: z.string(),
      monthlyBudgetUsd: z.number(),
      currentSpendUsd: z.number(),
      utilizationPercent: z.number(),
    }),
  ),
});

export const displayEventTypeSchema = z.enum([
  "prompt",
  "completion",
  "tool_call",
  "tool_result",
  "session_start",
  "session_end",
  "error",
  "usage_snapshot",
  "turn",
]);

export const eventFilterSchema = z.object({
  eventType: z.array(z.string()).optional(),
  provider: z.array(providerSchema).optional(),
  source: z.array(sourceSchema).optional(),
  userEmail: z.string().optional(),
  hasError: z.boolean().optional(),
  sortBy: z.enum(["date", "cost", "tokens", "latency"]).default("date"),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
  page: z.number().int().nonnegative().default(0),
});

export type Provider = z.infer<typeof providerSchema>;
export type TelemetrySource = z.infer<typeof sourceSchema>;
export type EventType = z.infer<typeof eventTypeSchema>;
export type DisplayEventType = z.infer<typeof displayEventTypeSchema>;
export type TelemetryEvent = z.infer<typeof telemetryEventSchema>;
export type OverviewPoint = z.infer<typeof overviewPointSchema>;
export type RecentEvent = z.infer<typeof recentEventSchema>;
export type OverviewResponse = z.infer<typeof overviewResponseSchema>;
export type EventFilter = z.infer<typeof eventFilterSchema>;

export const supportedProviders = [
  {
    id: "anthropic",
    label: "Claude Code",
    description: "Anthropic CLI and API telemetry",
  },
  {
    id: "openai",
    label: "Codex",
    description: "OpenAI CLI and API telemetry",
  },
  {
    id: "google",
    label: "Gemini",
    description: "Google CLI and API telemetry",
  },
  {
    id: "codeium",
    label: "Windsurf",
    description: "Windsurf Cascade Hooks telemetry",
  },
] as const;
