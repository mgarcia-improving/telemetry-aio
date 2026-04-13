from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_serializer

ProviderLiteral = Literal["anthropic", "openai", "google", "xai", "moonshot", "glm", "custom"]
SourceLiteral = Literal[
    "claude_code_cli",
    "claude_code_otel",
    "claude_code_hooks",
    "codex_cli",
    "gemini_cli",
    "provider_api",
    "jsonl_forwarder",
    "manual_import",
]
EventTypeLiteral = Literal[
    "prompt",
    "completion",
    "tool_call",
    "tool_result",
    "session_start",
    "session_end",
    "error",
    "usage_snapshot",
]


class TelemetryEventIn(BaseModel):
    external_id: str | None = None
    organization_slug: str
    project_slug: str
    provider: ProviderLiteral
    source: SourceLiteral
    event_type: EventTypeLiteral
    model: str
    session_id: str
    trace_id: str | None = None
    user_email: str
    user_display_name: str | None = None
    prompt: str | None = None
    response: str | None = None
    prompt_tokens: int | None = None
    completion_tokens: int | None = None
    total_tokens: int | None = None
    cost_usd: float | None = None
    latency_ms: float | None = None
    error_message: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    tool_name: str | None = None
    tool_input: str | None = None
    tool_output: str | None = None
    occurred_at: datetime
    received_at: datetime | None = None
    raw_payload: dict[str, Any] = Field(default_factory=dict)


class EventIngestResponse(BaseModel):
    raw_event_id: str = Field(serialization_alias="rawEventId")
    normalized_event_id: str = Field(serialization_alias="normalizedEventId")
    idempotency_key: str = Field(serialization_alias="idempotencyKey")
    duplicate: bool
    organization_slug: str = Field(serialization_alias="organizationSlug")
    project_slug: str = Field(serialization_alias="projectSlug")
    session_id: str = Field(serialization_alias="sessionId")
    occurred_at: datetime = Field(serialization_alias="occurredAt")

    model_config = ConfigDict(populate_by_name=True)

    @field_serializer("occurred_at")
    def serialize_occurred_at(self, value: datetime) -> str:
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        else:
            value = value.astimezone(timezone.utc)
        return value.isoformat().replace("+00:00", "Z")


class RecentEventOut(BaseModel):
    id: str
    provider: str
    source: str
    model: str
    event_type: str = Field(serialization_alias="eventType")
    user_email: str = Field(serialization_alias="userEmail")
    project_slug: str = Field(serialization_alias="projectSlug")
    occurred_at: datetime = Field(serialization_alias="occurredAt")
    total_tokens: int = Field(serialization_alias="totalTokens")
    cost_usd: float = Field(serialization_alias="costUsd")
    latency_ms: float = Field(serialization_alias="latencyMs")
    prompt_preview: str = Field(serialization_alias="promptPreview")
    response_preview: str = Field(serialization_alias="responsePreview")
    error_message: str | None = Field(default=None, serialization_alias="errorMessage")
    prompt_full: str = Field(default="", serialization_alias="promptFull")
    response_full: str = Field(default="", serialization_alias="responseFull")
    input_tokens: int = Field(default=0, serialization_alias="inputTokens")
    output_tokens: int = Field(default=0, serialization_alias="outputTokens")
    cache_read_tokens: int = Field(default=0, serialization_alias="cacheReadTokens")
    cache_creation_tokens: int = Field(default=0, serialization_alias="cacheCreationTokens")
    tool_names: list[str] = Field(default_factory=list, serialization_alias="toolNames")
    event_count: int = Field(default=1, serialization_alias="eventCount")
    usage_snapshot_count: int = Field(default=0, serialization_alias="usageSnapshotCount")
    activity_summary: str = Field(default="", serialization_alias="activitySummary")
    response_available: bool = Field(default=False, serialization_alias="responseAvailable")
    skill_name: str | None = Field(default=None, serialization_alias="skillName")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    @field_serializer("occurred_at")
    def serialize_occurred_at(self, value: datetime) -> str:
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        else:
            value = value.astimezone(timezone.utc)
        return value.isoformat().replace("+00:00", "Z")


class OverviewTotals(BaseModel):
    prompt_tokens: int = Field(serialization_alias="promptTokens")
    completion_tokens: int = Field(serialization_alias="completionTokens")
    total_tokens: int = Field(serialization_alias="totalTokens")
    cost_usd: float = Field(serialization_alias="costUsd")
    average_latency_ms: float = Field(serialization_alias="averageLatencyMs")
    error_count: int = Field(serialization_alias="errorCount")
    active_users: int = Field(serialization_alias="activeUsers")
    active_sessions: int = Field(serialization_alias="activeSessions")

    model_config = ConfigDict(populate_by_name=True)


class OverviewPoint(BaseModel):
    bucket: str
    tokens: int
    cost_usd: float = Field(serialization_alias="costUsd")
    latency_ms_avg: float = Field(serialization_alias="latencyMsAvg")
    errors: int

    model_config = ConfigDict(populate_by_name=True)


class ProviderBreakdown(BaseModel):
    provider: str
    events: int
    cost_usd: float = Field(serialization_alias="costUsd")
    total_tokens: int = Field(serialization_alias="totalTokens")

    model_config = ConfigDict(populate_by_name=True)


class BudgetView(BaseModel):
    project_slug: str = Field(serialization_alias="projectSlug")
    monthly_budget_usd: float = Field(serialization_alias="monthlyBudgetUsd")
    current_spend_usd: float = Field(serialization_alias="currentSpendUsd")
    utilization_percent: float = Field(serialization_alias="utilizationPercent")

    model_config = ConfigDict(populate_by_name=True)


class OverviewResponse(BaseModel):
    totals: OverviewTotals
    points: list[OverviewPoint]
    providers: list[ProviderBreakdown]
    budgets: list[BudgetView]


class ReconcileResponse(BaseModel):
    organization_slug: str
    rebuilt_hourly_rollups: int
    rebuilt_daily_rollups: int
    budget_snapshots_updated: int


class SessionListItem(BaseModel):
    session_id: str = Field(serialization_alias="sessionId")
    session_external_id: str = Field(serialization_alias="sessionExternalId")
    user_email: str = Field(serialization_alias="userEmail")
    user_display_name: str | None = Field(default=None, serialization_alias="userDisplayName")
    model: str
    source: str
    provider: str
    project_slug: str = Field(serialization_alias="projectSlug")
    event_count: int = Field(serialization_alias="eventCount")
    total_tokens: int = Field(serialization_alias="totalTokens")
    total_cost: float = Field(serialization_alias="totalCost")
    started_at: datetime = Field(serialization_alias="startedAt")
    ended_at: datetime | None = Field(default=None, serialization_alias="endedAt")
    duration_seconds: float = Field(serialization_alias="durationSeconds")

    model_config = ConfigDict(populate_by_name=True)

    @field_serializer("started_at")
    def serialize_started_at(self, value: datetime) -> str:
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        else:
            value = value.astimezone(timezone.utc)
        return value.isoformat().replace("+00:00", "Z")

    @field_serializer("ended_at")
    def serialize_ended_at(self, value: datetime | None) -> str | None:
        if value is None:
            return None
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        else:
            value = value.astimezone(timezone.utc)
        return value.isoformat().replace("+00:00", "Z")


class UserUsageItem(BaseModel):
    user_id: str = Field(serialization_alias="userId")
    email: str
    display_name: str | None = Field(default=None, serialization_alias="displayName")
    total_sessions: int = Field(serialization_alias="totalSessions")
    total_tokens: int = Field(serialization_alias="totalTokens")
    total_cost: float = Field(serialization_alias="totalCost")
    last_active: datetime = Field(serialization_alias="lastActive")
    top_models: list[str] = Field(default_factory=list, serialization_alias="topModels")

    model_config = ConfigDict(populate_by_name=True)

    @field_serializer("last_active")
    def serialize_last_active(self, value: datetime) -> str:
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        else:
            value = value.astimezone(timezone.utc)
        return value.isoformat().replace("+00:00", "Z")
