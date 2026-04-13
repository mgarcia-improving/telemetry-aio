from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.models import (
    ApiKey,
    Budget,
    BudgetSnapshot,
    Membership,
    NormalizedEvent,
    Organization,
    Project,
    Provider,
    ProviderModel,
    RawEvent,
    TelemetrySession,
    UsageRollupDaily,
    UsageRollupHourly,
    User,
)
from app.schemas import BudgetView, EventIngestResponse, OverviewPoint, OverviewResponse, OverviewTotals, ProviderBreakdown, RecentEventOut, SessionListItem, TelemetryEventIn, UserUsageItem

settings = get_settings()

PROVIDER_LABELS = {
    "anthropic": "Claude Code",
    "openai": "Codex",
    "google": "Gemini",
    "xai": "Grok",
    "moonshot": "Kimi",
    "glm": "GLM",
    "custom": "Custom",
}

DEFAULT_MODELS = {
    "anthropic": ["claude-3-7-sonnet", "claude-3-5-sonnet"],
    "openai": ["gpt-4o", "o3-mini"],
    "google": ["gemini-2.5-pro", "gemini-2.0-flash"],
}

CLAUDE_CODE_OTEL_SOURCE = "claude_code_otel"


class AuthorizationError(Exception):
    pass


@dataclass
class AuthenticatedScope:
    organization: Organization
    project: Project
    api_key: ApiKey | None


@dataclass
class ResolvedEventContext:
    scope: AuthenticatedScope
    user: User
    provider: Provider
    session: TelemetrySession


@dataclass
class BucketAccumulator:
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    cost_usd: float = 0
    error_count: int = 0
    latency_sum: float = 0
    latency_event_count: int = 0
    event_count: int = 0


@dataclass
class RecentEventAccumulator:
    id: str
    provider: str
    source: str
    model: str
    event_type: str
    user_email: str
    project_slug: str
    occurred_at: datetime
    prompt_full: str = ""
    response_full: str = ""
    total_tokens: int = 0
    cost_usd: float = 0
    latency_ms: float = 0
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_tokens: int = 0
    cache_creation_tokens: int = 0
    tool_names: set[str] = field(default_factory=set)
    event_count: int = 0
    usage_snapshot_count: int = 0
    error_message: str | None = None
    skill_name: str | None = None


def utcnow() -> datetime:
    return datetime.now(UTC)


def ensure_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def normalize_slug(value: str) -> str:
    return "-".join(part for part in value.strip().lower().replace("_", "-").split() if part)


def hash_api_key(raw_value: str) -> str:
    return sha256(f"{settings.api_key_salt}:{raw_value}".encode("utf-8")).hexdigest()


def key_prefix(raw_value: str) -> str:
    return raw_value[:8]


def build_idempotency_key(event: TelemetryEventIn) -> str:
    occurred_at = ensure_utc(event.occurred_at)
    parts = [
        event.organization_slug,
        event.project_slug,
        event.provider,
        event.source,
        event.event_type,
        event.session_id,
        event.user_email,
        event.external_id or "",
        occurred_at.isoformat(),
        str(event.total_tokens or 0),
        str(event.cost_usd or 0),
        event.trace_id or "",
    ]
    return sha256("|".join(parts).encode("utf-8")).hexdigest()


def floor_hour(value: datetime) -> datetime:
    return ensure_utc(value).replace(minute=0, second=0, microsecond=0)


def floor_day(value: datetime) -> datetime:
    return ensure_utc(value).replace(hour=0, minute=0, second=0, microsecond=0)


def truncate_text(value: str | None, limit: int = 120) -> str:
    if not value:
        return ""
    if len(value) <= limit:
        return value
    return f"{value[: limit - 1]}…"


def initialize_database() -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_defaults(db)


def seed_defaults(db: Session) -> None:
    for provider_id, label in PROVIDER_LABELS.items():
        provider = db.get(Provider, provider_id)
        if not provider:
            provider = Provider(id=provider_id, label=label)
            db.add(provider)
            db.flush()
        elif provider.label != label:
            provider.label = label

        for model_name in DEFAULT_MODELS.get(provider_id, []):
            existing_model = db.scalar(
                select(ProviderModel).where(ProviderModel.provider_id == provider_id, ProviderModel.name == model_name),
            )
            if not existing_model:
                db.add(ProviderModel(provider_id=provider_id, name=model_name))

    organization = db.scalar(select(Organization).where(Organization.slug == settings.bootstrap_organization_slug))
    if not organization:
        organization = Organization(slug=settings.bootstrap_organization_slug, name=settings.bootstrap_organization_name)
        db.add(organization)
        db.flush()

    project = db.scalar(
        select(Project).where(Project.organization_id == organization.id, Project.slug == settings.bootstrap_project_slug),
    )
    if not project:
        project = Project(
            organization_id=organization.id,
            slug=settings.bootstrap_project_slug,
            name=settings.bootstrap_project_name,
        )
        db.add(project)
        db.flush()

    user = db.scalar(select(User).where(User.email == settings.bootstrap_user_email))
    if not user:
        user = User(email=settings.bootstrap_user_email, display_name=settings.bootstrap_user_display_name)
        db.add(user)
        db.flush()

    membership = db.scalar(
        select(Membership).where(Membership.organization_id == organization.id, Membership.user_id == user.id),
    )
    if not membership:
        db.add(Membership(organization_id=organization.id, user_id=user.id, role="owner"))

    api_key_hash = hash_api_key(settings.bootstrap_api_key)
    existing_key = db.scalar(select(ApiKey).where(ApiKey.key_hash == api_key_hash))
    if not existing_key:
        db.add(
            ApiKey(
                organization_id=organization.id,
                project_id=project.id,
                name="Bootstrap Demo Key",
                key_prefix=key_prefix(settings.bootstrap_api_key),
                key_hash=api_key_hash,
            ),
        )

    budget = db.scalar(select(Budget).where(Budget.organization_id == organization.id, Budget.project_id == project.id))
    if not budget:
        db.add(
            Budget(
                organization_id=organization.id,
                project_id=project.id,
                monthly_budget_usd=settings.bootstrap_budget_usd,
            ),
        )

    db.commit()


def get_or_create_organization(db: Session, slug: str) -> Organization:
    normalized_slug = normalize_slug(slug)
    organization = db.scalar(select(Organization).where(Organization.slug == normalized_slug))
    if organization:
        return organization

    organization = Organization(slug=normalized_slug, name=slug.replace("-", " ").title())
    db.add(organization)
    db.flush()
    return organization


def get_or_create_project(db: Session, organization: Organization, slug: str) -> Project:
    normalized_slug = normalize_slug(slug)
    project = db.scalar(select(Project).where(Project.organization_id == organization.id, Project.slug == normalized_slug))
    if project:
        return project

    project = Project(organization_id=organization.id, slug=normalized_slug, name=slug.replace("-", " ").title())
    db.add(project)
    db.flush()
    return project


def get_or_create_user(db: Session, email: str, display_name: str | None) -> User:
    user = db.scalar(select(User).where(User.email == email.lower()))
    if user:
        if display_name and user.display_name != display_name:
            user.display_name = display_name
        return user

    user = User(email=email.lower(), display_name=display_name)
    db.add(user)
    db.flush()
    return user


def ensure_membership(db: Session, organization: Organization, user: User) -> Membership:
    membership = db.scalar(
        select(Membership).where(Membership.organization_id == organization.id, Membership.user_id == user.id),
    )
    if membership:
        return membership

    membership = Membership(organization_id=organization.id, user_id=user.id, role="member")
    db.add(membership)
    db.flush()
    return membership


def get_or_create_provider(db: Session, provider_id: str) -> Provider:
    provider = db.get(Provider, provider_id)
    if provider:
        return provider

    provider = Provider(id=provider_id, label=PROVIDER_LABELS.get(provider_id, provider_id.title()))
    db.add(provider)
    db.flush()
    return provider


def ensure_model(db: Session, provider: Provider, model_name: str) -> ProviderModel:
    model = db.scalar(select(ProviderModel).where(ProviderModel.provider_id == provider.id, ProviderModel.name == model_name))
    if model:
        return model

    model = ProviderModel(provider_id=provider.id, name=model_name)
    db.add(model)
    db.flush()
    return model


def build_session_metadata(existing_metadata: dict[str, Any] | None, event: TelemetryEventIn) -> dict[str, Any]:
    session_metadata = {**(existing_metadata or {}), **event.metadata}
    session_metadata["lastActivityAt"] = ensure_utc(event.occurred_at).isoformat()
    session_metadata["lastEventType"] = event.event_type
    return session_metadata


def authenticate_scope(db: Session, organization_slug: str, project_slug: str, raw_api_key: str | None) -> AuthenticatedScope:
    organization = get_or_create_organization(db, organization_slug)
    project = get_or_create_project(db, organization, project_slug)

    if not raw_api_key:
        if settings.allow_anonymous_ingest:
            return AuthenticatedScope(organization=organization, project=project, api_key=None)
        raise AuthorizationError("An API key is required for ingest requests.")

    hashed = hash_api_key(raw_api_key)
    api_key = db.scalar(select(ApiKey).where(ApiKey.key_hash == hashed))
    if not api_key:
        raise AuthorizationError("The provided API key is invalid.")

    if api_key.organization_id != organization.id:
        raise AuthorizationError("The provided API key does not belong to this organization.")

    if api_key.project_id and api_key.project_id != project.id:
        raise AuthorizationError("The provided API key does not grant access to this project.")

    api_key.last_used_at = utcnow()
    return AuthenticatedScope(organization=organization, project=project, api_key=api_key)


def get_or_create_session(
    db: Session,
    organization: Organization,
    project: Project,
    provider: Provider,
    user: User,
    event: TelemetryEventIn,
) -> TelemetrySession:
    occurred_at = ensure_utc(event.occurred_at)
    session = db.scalar(
        select(TelemetrySession).where(
            TelemetrySession.organization_id == organization.id,
            TelemetrySession.project_id == project.id,
            TelemetrySession.provider_id == provider.id,
            TelemetrySession.source == event.source,
            TelemetrySession.session_external_id == event.session_id,
        ),
    )
    if session:
        session.trace_id = event.trace_id or session.trace_id
        session.model = event.model
        session.session_metadata = build_session_metadata(session.session_metadata, event)
        if event.event_type == "session_end":
            session.ended_at = occurred_at
        return session

    session = TelemetrySession(
        organization_id=organization.id,
        project_id=project.id,
        provider_id=provider.id,
        user_id=user.id,
        source=event.source,
        session_external_id=event.session_id,
        trace_id=event.trace_id,
        model=event.model,
        session_metadata=build_session_metadata(None, event),
        started_at=occurred_at,
        ended_at=occurred_at if event.event_type == "session_end" else None,
    )
    db.add(session)
    db.flush()
    return session


def build_raw_payload(event: TelemetryEventIn) -> dict[str, Any]:
    if event.raw_payload:
        return event.raw_payload

    return event.model_dump(mode="json")


def resolve_event_context(
    db: Session,
    event: TelemetryEventIn,
    raw_api_key: str | None,
    authenticated_scope: AuthenticatedScope | None = None,
) -> ResolvedEventContext:
    expected_organization_slug = normalize_slug(event.organization_slug)
    expected_project_slug = normalize_slug(event.project_slug)
    scope = authenticated_scope
    if not scope or scope.organization.slug != expected_organization_slug or scope.project.slug != expected_project_slug:
        scope = authenticate_scope(db, event.organization_slug, event.project_slug, raw_api_key)

    user = get_or_create_user(db, event.user_email, event.user_display_name)
    ensure_membership(db, scope.organization, user)
    provider = get_or_create_provider(db, event.provider)
    ensure_model(db, provider, event.model)
    session = get_or_create_session(db, scope.organization, scope.project, provider, user, event)
    return ResolvedEventContext(scope=scope, user=user, provider=provider, session=session)


def store_event(
    db: Session,
    context: ResolvedEventContext,
    event: TelemetryEventIn,
    idempotency_key: str | None,
) -> tuple[EventIngestResponse, bool]:
    occurred_at = ensure_utc(event.occurred_at)
    received_at = ensure_utc(event.received_at) if event.received_at else utcnow()
    resolved_idempotency_key = idempotency_key or build_idempotency_key(event)
    existing_raw = db.scalar(select(RawEvent).where(RawEvent.idempotency_key == resolved_idempotency_key))
    if existing_raw and existing_raw.normalized_event:
        normalized = existing_raw.normalized_event
        return (
            EventIngestResponse(
                raw_event_id=existing_raw.id,
                normalized_event_id=normalized.id,
                idempotency_key=resolved_idempotency_key,
                duplicate=True,
                organization_slug=context.scope.organization.slug,
                project_slug=context.scope.project.slug,
                session_id=context.session.session_external_id,
                occurred_at=normalized.occurred_at,
            ),
            False,
        )

    prompt_tokens = event.prompt_tokens or 0
    completion_tokens = event.completion_tokens or 0
    total_tokens = event.total_tokens or prompt_tokens + completion_tokens
    cost_usd = event.cost_usd or 0.0
    if cost_usd == 0.0 and (prompt_tokens or completion_tokens) and event.model:
        from app.pricing import calculate_cost

        calculated = calculate_cost(event.model, prompt_tokens, completion_tokens)
        if calculated is not None:
            cost_usd = calculated
    latency_ms = event.latency_ms or 0.0

    raw_event = RawEvent(
        organization_id=context.scope.organization.id,
        project_id=context.scope.project.id,
        session_id=context.session.id,
        external_id=event.external_id,
        idempotency_key=resolved_idempotency_key,
        source=event.source,
        payload=build_raw_payload(event),
        received_at=received_at,
    )
    db.add(raw_event)
    db.flush()

    normalized_event = NormalizedEvent(
        raw_event_id=raw_event.id,
        organization_id=context.scope.organization.id,
        project_id=context.scope.project.id,
        session_id=context.session.id,
        user_id=context.user.id,
        provider_id=context.provider.id,
        external_id=event.external_id,
        trace_id=event.trace_id,
        source=event.source,
        event_type=event.event_type,
        model=event.model,
        prompt=event.prompt,
        response=event.response,
        prompt_tokens=prompt_tokens,
        completion_tokens=completion_tokens,
        total_tokens=total_tokens,
        cost_usd=cost_usd,
        latency_ms=latency_ms,
        error_message=event.error_message,
        tool_name=event.tool_name,
        tool_input=event.tool_input,
        tool_output=event.tool_output,
        event_metadata=event.metadata,
        occurred_at=occurred_at,
        received_at=received_at,
    )
    db.add(normalized_event)
    db.flush()
    raw_event.normalized_event = normalized_event

    return (
        EventIngestResponse(
            raw_event_id=raw_event.id,
            normalized_event_id=normalized_event.id,
            idempotency_key=resolved_idempotency_key,
            duplicate=False,
            organization_slug=context.scope.organization.slug,
            project_slug=context.scope.project.slug,
            session_id=context.session.session_external_id,
            occurred_at=normalized_event.occurred_at,
        ),
        True,
    )


def ingest_event(db: Session, event: TelemetryEventIn, raw_api_key: str | None, idempotency_key: str | None) -> EventIngestResponse:
    context = resolve_event_context(db, event, raw_api_key)
    response, created = store_event(db, context, event, idempotency_key=idempotency_key)
    if created:
        rebuild_rollups_for_organization(db, context.scope.organization)
        sync_budget_snapshots(db, context.scope.organization)
    db.commit()
    return response


def ingest_events_batch(db: Session, events: list[TelemetryEventIn], raw_api_key: str | None) -> dict[str, int]:
    if not events:
        return {"accepted": 0, "duplicates": 0}

    scope_cache: dict[tuple[str, str], AuthenticatedScope] = {}
    organizations_to_rebuild: dict[str, Organization] = {}
    accepted = 0
    duplicates = 0

    for event in events:
        scope_key = (normalize_slug(event.organization_slug), normalize_slug(event.project_slug))
        context = resolve_event_context(db, event, raw_api_key, authenticated_scope=scope_cache.get(scope_key))
        scope_cache[scope_key] = context.scope
        try:
            _, created = store_event(db, context, event, idempotency_key=None)
        except Exception as exc:
            print(
                "telemetry-aio ingest batch event failed "
                f"source={event.source} event_type={event.event_type} model={event.model!r} "
                f"session_id={event.session_id!r} user_email={event.user_email!r} external_id={event.external_id!r} "
                f"error={exc!r}"
            )
            raise
        if created:
            accepted += 1
            organizations_to_rebuild[context.scope.organization.id] = context.scope.organization
        else:
            duplicates += 1

    for organization in organizations_to_rebuild.values():
        rebuild_rollups_for_organization(db, organization)
        sync_budget_snapshots(db, organization)

    db.commit()
    return {"accepted": accepted, "duplicates": duplicates}


def touch_session_activity_batch(db: Session, events: list[TelemetryEventIn], raw_api_key: str | None) -> dict[str, int]:
    if not events:
        return {"accepted": 0}

    scope_cache: dict[tuple[str, str], AuthenticatedScope] = {}
    accepted = 0
    for event in events:
        scope_key = (normalize_slug(event.organization_slug), normalize_slug(event.project_slug))
        context = resolve_event_context(db, event, raw_api_key, authenticated_scope=scope_cache.get(scope_key))
        scope_cache[scope_key] = context.scope
        accepted += 1

    db.commit()
    return {"accepted": accepted}


def rebuild_rollups_for_organization(db: Session, organization: Organization) -> tuple[int, int]:
    db.execute(delete(UsageRollupHourly).where(UsageRollupHourly.organization_id == organization.id))
    db.execute(delete(UsageRollupDaily).where(UsageRollupDaily.organization_id == organization.id))

    events = list(
        db.scalars(
            select(NormalizedEvent).where(NormalizedEvent.organization_id == organization.id).order_by(NormalizedEvent.occurred_at.asc()),
        ),
    )

    hourly: dict[tuple[str, str, str, datetime], BucketAccumulator] = defaultdict(BucketAccumulator)
    daily: dict[tuple[str, str, str, datetime], BucketAccumulator] = defaultdict(BucketAccumulator)

    for event in events:
        hourly_key = (event.organization_id, event.project_id, event.provider_id, floor_hour(event.occurred_at))
        daily_key = (event.organization_id, event.project_id, event.provider_id, floor_day(event.occurred_at))

        for target, key in ((hourly, hourly_key), (daily, daily_key)):
            bucket = target[key]
            bucket.prompt_tokens += event.prompt_tokens
            bucket.completion_tokens += event.completion_tokens
            bucket.total_tokens += event.total_tokens
            bucket.cost_usd += event.cost_usd
            bucket.error_count += 1 if event.error_message or event.event_type == "error" else 0
            if event.latency_ms > 0:
                bucket.latency_sum += event.latency_ms
                bucket.latency_event_count += 1
            bucket.event_count += 1

    for (organization_id, project_id, provider_id, bucket_start), values in hourly.items():
        db.add(
            UsageRollupHourly(
                organization_id=organization_id,
                project_id=project_id,
                provider_id=provider_id,
                bucket_start=bucket_start,
                prompt_tokens=values.prompt_tokens,
                completion_tokens=values.completion_tokens,
                total_tokens=values.total_tokens,
                cost_usd=values.cost_usd,
                error_count=values.error_count,
                average_latency_ms=round(values.latency_sum / values.latency_event_count, 2) if values.latency_event_count else 0,
            ),
        )

    for (organization_id, project_id, provider_id, bucket_start), values in daily.items():
        db.add(
            UsageRollupDaily(
                organization_id=organization_id,
                project_id=project_id,
                provider_id=provider_id,
                bucket_start=bucket_start,
                prompt_tokens=values.prompt_tokens,
                completion_tokens=values.completion_tokens,
                total_tokens=values.total_tokens,
                cost_usd=values.cost_usd,
                error_count=values.error_count,
                average_latency_ms=round(values.latency_sum / values.latency_event_count, 2) if values.latency_event_count else 0,
            ),
        )

    db.flush()
    return len(hourly), len(daily)


def sync_budget_snapshots(db: Session, organization: Organization) -> int:
    current_month_start = utcnow().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    snapshots_updated = 0

    budgets = list(db.scalars(select(Budget).where(Budget.organization_id == organization.id)))
    for budget in budgets:
        spend = sum(
            event.cost_usd
            for event in db.scalars(
                select(NormalizedEvent).where(
                    NormalizedEvent.organization_id == organization.id,
                    NormalizedEvent.project_id == budget.project_id,
                    NormalizedEvent.occurred_at >= current_month_start,
                ),
            )
        )
        today = utcnow().date()
        snapshot = next((item for item in budget.snapshots if item.snapshot_at.date() == today), None)
        if snapshot:
            snapshot.spend_usd = spend
        else:
            db.add(BudgetSnapshot(budget_id=budget.id, spend_usd=spend))
        snapshots_updated += 1

    db.flush()
    return snapshots_updated


def parse_int(value: Any) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return 0


def get_otel_attributes(event: NormalizedEvent) -> dict[str, Any]:
    if not isinstance(event.event_metadata, dict):
        return {}
    attributes = event.event_metadata.get("otelAttributes")
    return attributes if isinstance(attributes, dict) else {}


def get_event_token_breakdown(event: NormalizedEvent) -> tuple[int, int, int, int]:
    if event.source == CLAUDE_CODE_OTEL_SOURCE:
        attributes = get_otel_attributes(event)
        input_tokens = parse_int(attributes.get("input_tokens"))
        output_tokens = parse_int(attributes.get("output_tokens"))
        cache_read_tokens = parse_int(attributes.get("cache_read_tokens"))
        cache_creation_tokens = parse_int(attributes.get("cache_creation_tokens"))
        if any((input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens)):
            return input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens

    prompt_tokens = event.prompt_tokens or 0
    completion_tokens = event.completion_tokens or 0
    cache_read_tokens = max((event.total_tokens or 0) - prompt_tokens - completion_tokens, 0)
    return prompt_tokens, completion_tokens, cache_read_tokens, 0


def get_recent_event_group_key(event: NormalizedEvent) -> str:
    if event.source == CLAUDE_CODE_OTEL_SOURCE and event.trace_id:
        return f"{event.source}:{event.trace_id}"
    return f"{event.source}:{event.id}"


def get_event_response_text(event: NormalizedEvent) -> str:
    if not event.response:
        return ""
    if event.source == CLAUDE_CODE_OTEL_SOURCE and event.response.startswith("claude_code."):
        return ""
    return event.response


_SKILL_PATTERN = re.compile(r"^/([a-zA-Z][a-zA-Z0-9_:-]*)")


def detect_skill_name(prompt: str | None, metadata: dict[str, Any] | None) -> str | None:
    if metadata and isinstance(metadata, dict):
        otel_attrs = metadata.get("otelAttributes", {})
        if isinstance(otel_attrs, dict):
            for key in ("command.name", "skill.name"):
                val = otel_attrs.get(key)
                if isinstance(val, str) and val:
                    return val
    if prompt:
        match = _SKILL_PATTERN.match(prompt.strip())
        if match:
            return match.group(1)
    return None


def build_activity_summary(group: RecentEventAccumulator) -> str:
    parts: list[str] = []
    if group.prompt_full:
        parts.append("1 prompt")
    if group.usage_snapshot_count:
        label = "model call" if group.usage_snapshot_count == 1 else "model calls"
        parts.append(f"{group.usage_snapshot_count} {label}")
    if group.tool_names:
        label = "tool" if len(group.tool_names) == 1 else "tools"
        parts.append(f"{len(group.tool_names)} {label}")
    if group.error_message:
        parts.append("error")
    if not parts:
        label = "event" if group.event_count == 1 else "events"
        parts.append(f"{group.event_count} {label}")
    return " · ".join(parts)


def merge_recent_event(group: RecentEventAccumulator, event: NormalizedEvent) -> None:
    group.event_count += 1
    event_occurred_at = ensure_utc(event.occurred_at)
    if event_occurred_at > group.occurred_at:
        group.occurred_at = event_occurred_at

    if event.event_type == "usage_snapshot" and event.model:
        group.model = event.model
    elif group.model == "claude-code" and event.model:
        group.model = event.model

    if event.prompt and not group.prompt_full:
        group.prompt_full = event.prompt

    if not group.skill_name:
        group.skill_name = detect_skill_name(event.prompt, event.event_metadata)

    response_text = get_event_response_text(event)
    if response_text and not group.response_full:
        group.response_full = response_text

    if event.error_message:
        group.error_message = event.error_message

    tool_name = event.tool_name or get_otel_attributes(event).get("tool_name")
    if isinstance(tool_name, str) and tool_name:
        group.tool_names.add(tool_name)

    input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens = get_event_token_breakdown(event)
    if event.event_type == "usage_snapshot":
        group.usage_snapshot_count += 1
        group.total_tokens += event.total_tokens
        group.cost_usd += event.cost_usd
        group.latency_ms += event.latency_ms
        group.input_tokens += input_tokens
        group.output_tokens += output_tokens
        group.cache_read_tokens += cache_read_tokens
        group.cache_creation_tokens += cache_creation_tokens
        return

    if group.event_count == 1:
        group.total_tokens = event.total_tokens
        group.cost_usd = event.cost_usd
        group.latency_ms = event.latency_ms
        group.input_tokens = input_tokens
        group.output_tokens = output_tokens
        group.cache_read_tokens = cache_read_tokens
        group.cache_creation_tokens = cache_creation_tokens


def build_recent_event_out(event: NormalizedEvent, user_email: str, project_slug: str) -> RecentEventOut:
    input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens = get_event_token_breakdown(event)
    prompt_full = event.prompt or ""
    response_full = get_event_response_text(event)
    tool_names = [event.tool_name] if event.tool_name else []
    usage_snapshot_count = 1 if event.total_tokens or event.cost_usd or event.latency_ms else 0
    return RecentEventOut(
        id=event.id,
        provider=event.provider_id,
        source=event.source,
        model=event.model,
        event_type=event.event_type,
        user_email=user_email,
        project_slug=project_slug,
        occurred_at=event.occurred_at,
        total_tokens=event.total_tokens,
        cost_usd=event.cost_usd,
        latency_ms=event.latency_ms,
        prompt_preview=truncate_text(prompt_full),
        response_preview=truncate_text(response_full),
        error_message=event.error_message,
        prompt_full=prompt_full,
        response_full=response_full,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        cache_read_tokens=cache_read_tokens,
        cache_creation_tokens=cache_creation_tokens,
        tool_names=tool_names,
        event_count=1,
        usage_snapshot_count=usage_snapshot_count,
        activity_summary=event.event_type.replace("_", " "),
        response_available=bool(response_full),
        skill_name=detect_skill_name(prompt_full, event.event_metadata),
    )


def build_recent_event_out_from_group(group: RecentEventAccumulator) -> RecentEventOut:
    return RecentEventOut(
        id=group.id,
        provider=group.provider,
        source=group.source,
        model=group.model,
        event_type="turn",
        user_email=group.user_email,
        project_slug=group.project_slug,
        occurred_at=group.occurred_at,
        total_tokens=group.total_tokens,
        cost_usd=round(group.cost_usd, 4),
        latency_ms=round(group.latency_ms, 2),
        prompt_preview=truncate_text(group.prompt_full),
        response_preview=truncate_text(group.response_full),
        error_message=group.error_message,
        prompt_full=group.prompt_full,
        response_full=group.response_full,
        input_tokens=group.input_tokens,
        output_tokens=group.output_tokens,
        cache_read_tokens=group.cache_read_tokens,
        cache_creation_tokens=group.cache_creation_tokens,
        tool_names=sorted(group.tool_names),
        event_count=group.event_count,
        usage_snapshot_count=group.usage_snapshot_count,
        activity_summary=build_activity_summary(group),
        response_available=bool(group.response_full),
        skill_name=group.skill_name,
    )


def get_recent_events(
    db: Session,
    organization_slug: str,
    limit: int = 20,
    offset: int = 0,
    event_types: list[str] | None = None,
    providers: list[str] | None = None,
    sources: list[str] | None = None,
    user_email: str | None = None,
    session_id: str | None = None,
    has_error: bool | None = None,
    sort_by: str = "date",
    sort_dir: str = "desc",
) -> list[RecentEventOut]:
    organization = db.scalar(select(Organization).where(Organization.slug == normalize_slug(organization_slug)))
    if not organization:
        return []

    include_turns = event_types is None or "turn" in event_types
    raw_event_types = [et for et in event_types if et != "turn"] if event_types else None

    query = select(NormalizedEvent).where(NormalizedEvent.organization_id == organization.id)

    if session_id:
        from app.models import TelemetrySession as TS

        session_row = db.scalar(
            select(TS).where(TS.organization_id == organization.id, TS.session_external_id == session_id),
        )
        if session_row:
            query = query.where(NormalizedEvent.session_id == session_row.id)
        else:
            return []

    if providers:
        query = query.where(NormalizedEvent.provider_id.in_(providers))
    if sources:
        query = query.where(NormalizedEvent.source.in_(sources))
    if user_email:
        user_row = db.scalar(select(User).where(User.email == user_email))
        if user_row:
            query = query.where(NormalizedEvent.user_id == user_row.id)
        else:
            return []
    if has_error is True:
        query = query.where(NormalizedEvent.error_message.isnot(None))
    elif has_error is False:
        query = query.where(NormalizedEvent.error_message.is_(None))
    if raw_event_types and not include_turns:
        query = query.where(NormalizedEvent.event_type.in_(raw_event_types))

    events = list(
        db.scalars(
            query.order_by(NormalizedEvent.occurred_at.desc())
            .limit(max(limit * 25, 100)),
        ),
    )

    projects = {project.id: project for project in db.scalars(select(Project).where(Project.organization_id == organization.id))}
    users = {user.id: user for user in db.scalars(select(User))}

    grouped_events: dict[str, RecentEventAccumulator] = {}
    recent_items: list[RecentEventOut] = []

    for event in events:
        evt_user_email = users[event.user_id].email if event.user_id in users else "unknown"
        project_slug = projects[event.project_id].slug if event.project_id in projects else "unknown"

        if event.source != CLAUDE_CODE_OTEL_SOURCE:
            item = build_recent_event_out(event, user_email=evt_user_email, project_slug=project_slug)
            if raw_event_types and item.event_type not in raw_event_types:
                continue
            recent_items.append(item)
            continue

        if not include_turns:
            continue

        group_key = get_recent_event_group_key(event)
        group = grouped_events.get(group_key)
        if not group:
            group = RecentEventAccumulator(
                id=event.trace_id or event.id,
                provider=event.provider_id,
                source=event.source,
                model=event.model,
                event_type=event.event_type,
                user_email=evt_user_email,
                project_slug=project_slug,
                occurred_at=ensure_utc(event.occurred_at),
            )
            grouped_events[group_key] = group

        merge_recent_event(group, event)

    recent_items.extend(build_recent_event_out_from_group(group) for group in grouped_events.values())

    sort_keys = {
        "date": lambda item: ensure_utc(item.occurred_at),
        "cost": lambda item: item.cost_usd,
        "tokens": lambda item: item.total_tokens,
        "latency": lambda item: item.latency_ms,
    }
    key_fn = sort_keys.get(sort_by, sort_keys["date"])
    recent_items.sort(key=key_fn, reverse=(sort_dir == "desc"))

    return recent_items[offset : offset + limit]


def get_active_session_count(db: Session, organization: Organization) -> int:
    active_after = utcnow() - timedelta(minutes=settings.active_session_window_minutes)
    sessions = list(
        db.scalars(
            select(TelemetrySession).where(
                TelemetrySession.organization_id == organization.id,
                TelemetrySession.updated_at >= active_after,
            ),
        ),
    )
    return sum(1 for session in sessions if session.ended_at is None or session.ended_at >= active_after)


def get_overview(db: Session, organization_slug: str, range_hours: int = 24 * 7) -> OverviewResponse:
    organization = db.scalar(select(Organization).where(Organization.slug == normalize_slug(organization_slug)))
    if not organization:
        return OverviewResponse(
            totals=OverviewTotals(
                prompt_tokens=0,
                completion_tokens=0,
                total_tokens=0,
                cost_usd=0,
                average_latency_ms=0,
                error_count=0,
                active_users=0,
                active_sessions=0,
            ),
            points=[],
            providers=[],
            budgets=[],
        )

    start_at = utcnow() - timedelta(hours=range_hours)
    events = list(
        db.scalars(
            select(NormalizedEvent)
            .where(NormalizedEvent.organization_id == organization.id, NormalizedEvent.occurred_at >= start_at)
            .order_by(NormalizedEvent.occurred_at.asc()),
        ),
    )

    latency_samples = [event.latency_ms for event in events if event.latency_ms > 0]

    totals = OverviewTotals(
        prompt_tokens=sum(event.prompt_tokens for event in events),
        completion_tokens=sum(event.completion_tokens for event in events),
        total_tokens=sum(event.total_tokens for event in events),
        cost_usd=round(sum(event.cost_usd for event in events), 4),
        average_latency_ms=round(sum(latency_samples) / len(latency_samples), 2) if latency_samples else 0,
        error_count=sum(1 for event in events if event.error_message or event.event_type == "error"),
        active_users=len({event.user_id for event in events}),
        active_sessions=get_active_session_count(db, organization),
    )

    point_map: dict[datetime, BucketAccumulator] = defaultdict(BucketAccumulator)
    provider_map: dict[str, ProviderBreakdown] = {}

    for event in events:
        bucket = floor_day(event.occurred_at)
        aggregate = point_map[bucket]
        aggregate.prompt_tokens += event.prompt_tokens
        aggregate.completion_tokens += event.completion_tokens
        aggregate.total_tokens += event.total_tokens
        aggregate.cost_usd += event.cost_usd
        aggregate.error_count += 1 if event.error_message or event.event_type == "error" else 0
        if event.latency_ms > 0:
            aggregate.latency_sum += event.latency_ms
            aggregate.latency_event_count += 1
        aggregate.event_count += 1

        provider_breakdown = provider_map.get(event.provider_id)
        if not provider_breakdown:
            provider_breakdown = ProviderBreakdown(provider=event.provider_id, events=0, cost_usd=0, total_tokens=0)
            provider_map[event.provider_id] = provider_breakdown
        provider_breakdown.events += 1
        provider_breakdown.cost_usd = round(provider_breakdown.cost_usd + event.cost_usd, 4)
        provider_breakdown.total_tokens += event.total_tokens

    points = [
        OverviewPoint(
            bucket=bucket.strftime("%b %d"),
            tokens=values.total_tokens,
            cost_usd=round(values.cost_usd, 4),
            latency_ms_avg=round(values.latency_sum / values.latency_event_count, 2) if values.latency_event_count else 0,
            errors=values.error_count,
        )
        for bucket, values in sorted(point_map.items(), key=lambda item: item[0])
    ]

    budgets = list(db.scalars(select(Budget).where(Budget.organization_id == organization.id)))
    projects = {project.id: project for project in db.scalars(select(Project).where(Project.organization_id == organization.id))}
    current_month_start = utcnow().replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    budget_views = []
    for budget in budgets:
        project = projects.get(budget.project_id)
        if not project:
            continue

        current_spend = sum(
            event.cost_usd
            for event in db.scalars(
                select(NormalizedEvent).where(
                    NormalizedEvent.organization_id == organization.id,
                    NormalizedEvent.project_id == budget.project_id,
                    NormalizedEvent.occurred_at >= current_month_start,
                ),
            )
        )
        budget_views.append(
            BudgetView(
                project_slug=project.slug,
                monthly_budget_usd=budget.monthly_budget_usd,
                current_spend_usd=round(current_spend, 4),
                utilization_percent=round((current_spend / budget.monthly_budget_usd) * 100, 2) if budget.monthly_budget_usd else 0,
            ),
        )

    return OverviewResponse(
        totals=totals,
        points=points,
        providers=sorted(provider_map.values(), key=lambda item: item.cost_usd, reverse=True),
        budgets=budget_views,
    )


def reconcile_organization(db: Session, organization_slug: str) -> tuple[int, int, int]:
    organization = db.scalar(select(Organization).where(Organization.slug == normalize_slug(organization_slug)))
    if not organization:
        return 0, 0, 0

    hourly, daily = rebuild_rollups_for_organization(db, organization)
    budgets = sync_budget_snapshots(db, organization)
    db.commit()
    return hourly, daily, budgets


def get_sessions_list(
    db: Session,
    organization_slug: str,
    *,
    user_email: str | None = None,
    project_slug: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[SessionListItem]:
    slug = normalize_slug(organization_slug)
    organization = db.scalar(select(Organization).where(Organization.slug == slug))
    if not organization:
        return []

    query = select(TelemetrySession).where(TelemetrySession.organization_id == organization.id)

    if project_slug:
        project = db.scalar(
            select(Project).where(Project.organization_id == organization.id, Project.slug == normalize_slug(project_slug)),
        )
        if not project:
            return []
        query = query.where(TelemetrySession.project_id == project.id)

    if user_email:
        user = db.scalar(select(User).where(User.email == user_email.lower()))
        if not user:
            return []
        query = query.where(TelemetrySession.user_id == user.id)

    sessions = db.scalars(query.order_by(TelemetrySession.updated_at.desc()).limit(limit).offset(offset)).all()

    user_cache: dict[str, User] = {}
    project_cache: dict[str, Project] = {}
    results: list[SessionListItem] = []

    for session in sessions:
        if session.user_id not in user_cache:
            user_cache[session.user_id] = db.get(User, session.user_id)
        if session.project_id not in project_cache:
            project_cache[session.project_id] = db.get(Project, session.project_id)

        user_obj = user_cache[session.user_id]
        project_obj = project_cache[session.project_id]

        from sqlalchemy import func as sqlfunc

        event_stats = db.execute(
            select(
                sqlfunc.count(NormalizedEvent.id).label("event_count"),
                sqlfunc.coalesce(sqlfunc.sum(NormalizedEvent.total_tokens), 0).label("total_tokens"),
                sqlfunc.coalesce(sqlfunc.sum(NormalizedEvent.cost_usd), 0).label("total_cost"),
            ).where(NormalizedEvent.session_id == session.id),
        ).one()

        started = ensure_utc(session.started_at) if session.started_at else utcnow()
        ended = ensure_utc(session.ended_at) if session.ended_at else ensure_utc(session.updated_at)
        duration = max((ended - started).total_seconds(), 0)

        results.append(
            SessionListItem(
                session_id=session.id,
                session_external_id=session.session_external_id or session.id,
                user_email=user_obj.email if user_obj else "unknown",
                user_display_name=user_obj.display_name if user_obj else None,
                model=session.model or "unknown",
                source=session.source or "unknown",
                provider=session.provider_id or "unknown",
                project_slug=project_obj.slug if project_obj else "unknown",
                event_count=event_stats.event_count,
                total_tokens=event_stats.total_tokens,
                total_cost=round(float(event_stats.total_cost), 4),
                started_at=started,
                ended_at=session.ended_at,
                duration_seconds=round(duration, 1),
            ),
        )

    return results


def get_users_usage(db: Session, organization_slug: str) -> list[UserUsageItem]:
    slug = normalize_slug(organization_slug)
    organization = db.scalar(select(Organization).where(Organization.slug == slug))
    if not organization:
        return []

    memberships = db.scalars(
        select(Membership).where(Membership.organization_id == organization.id),
    ).all()

    from sqlalchemy import func as sqlfunc

    results: list[UserUsageItem] = []
    for membership in memberships:
        user = db.get(User, membership.user_id)
        if not user:
            continue

        stats = db.execute(
            select(
                sqlfunc.count(sqlfunc.distinct(NormalizedEvent.session_id)).label("total_sessions"),
                sqlfunc.coalesce(sqlfunc.sum(NormalizedEvent.total_tokens), 0).label("total_tokens"),
                sqlfunc.coalesce(sqlfunc.sum(NormalizedEvent.cost_usd), 0).label("total_cost"),
                sqlfunc.max(NormalizedEvent.occurred_at).label("last_active"),
            ).where(
                NormalizedEvent.organization_id == organization.id,
                NormalizedEvent.user_id == user.id,
            ),
        ).one()

        if stats.total_sessions == 0:
            continue

        top_models_rows = db.execute(
            select(NormalizedEvent.model, sqlfunc.count(NormalizedEvent.id).label("cnt"))
            .where(NormalizedEvent.organization_id == organization.id, NormalizedEvent.user_id == user.id)
            .group_by(NormalizedEvent.model)
            .order_by(sqlfunc.count(NormalizedEvent.id).desc())
            .limit(3),
        ).all()

        last_active = ensure_utc(stats.last_active) if stats.last_active else utcnow()

        results.append(
            UserUsageItem(
                user_id=user.id,
                email=user.email,
                display_name=user.display_name,
                total_sessions=stats.total_sessions,
                total_tokens=stats.total_tokens,
                total_cost=round(float(stats.total_cost), 4),
                last_active=last_active,
                top_models=[row.model for row in top_models_rows if row.model],
            ),
        )

    results.sort(key=lambda u: u.total_cost, reverse=True)
    return results
