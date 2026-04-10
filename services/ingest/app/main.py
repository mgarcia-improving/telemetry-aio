from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import Body, Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db

RAW_LOG_PATH = Path(__file__).resolve().parent.parent / "logs" / "raw_output.log"
RAW_LOG_PATH.parent.mkdir(parents=True, exist_ok=True)


def _log_raw(message: str) -> None:
    """Print to stdout and append to the raw output log file."""
    timestamp = datetime.now(timezone.utc).isoformat()
    entry = f"[{timestamp}] {message}\n"
    print(entry, end="")
    with open(RAW_LOG_PATH, "a") as f:
        f.write(entry)
from app.otlp import parse_claude_code_otlp_logs, parse_claude_code_otlp_metrics
from app.schemas import EventIngestResponse, OverviewResponse, ReconcileResponse, RecentEventOut, TelemetryEventIn
from app.service import (
    AuthorizationError,
    get_overview,
    get_recent_events,
    ingest_event,
    ingest_events_batch,
    initialize_database,
    reconcile_organization,
    touch_session_activity_batch,
)

settings = get_settings()
app = FastAPI(title=settings.app_name, version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup() -> None:
    initialize_database()


def resolve_otlp_scope(
    organization_slug: str | None,
    project_slug: str | None,
    x_organization_slug: str | None,
    x_project_slug: str | None,
) -> tuple[str, str]:
    resolved_organization_slug = organization_slug or x_organization_slug or settings.bootstrap_organization_slug
    resolved_project_slug = project_slug or x_project_slug or settings.bootstrap_project_slug
    return resolved_organization_slug, resolved_project_slug


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "environment": settings.environment}


@app.post("/api/v1/events", response_model=EventIngestResponse)
def create_event(
    payload: TelemetryEventIn,
    db: Session = Depends(get_db),
    x_api_key: str | None = Header(default=None),
    x_idempotency_key: str | None = Header(default=None),
) -> EventIngestResponse:
    _log_raw(
        f"\n{'='*80}\n"
        f"telemetry-aio RAW EVENT RECEIVED\n"
        f"  source={payload.source} event_type={payload.event_type} model={payload.model}\n"
        f"  user={payload.user_email} session_id={payload.session_id}\n"
        f"  prompt_tokens={payload.prompt_tokens} completion_tokens={payload.completion_tokens} cost_usd={payload.cost_usd}\n"
        f"  prompt={payload.prompt[:200] + '...' if payload.prompt and len(payload.prompt) > 200 else payload.prompt}\n"
        f"  response={payload.response[:200] + '...' if payload.response and len(payload.response) > 200 else payload.response}\n"
        f"  raw_payload={json.dumps(payload.raw_payload, indent=2, default=str)}\n"
        f"{'='*80}"
    )
    try:
        return ingest_event(db, payload, raw_api_key=x_api_key, idempotency_key=x_idempotency_key)
    except AuthorizationError as exc:
        db.rollback()
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/otlp/v1/logs")
@app.post("/v1/logs")
def ingest_otlp_logs(
    payload: dict[str, Any] = Body(...),
    organization_slug: str | None = Query(default=None),
    project_slug: str | None = Query(default=None),
    db: Session = Depends(get_db),
    x_api_key: str | None = Header(default=None),
    x_organization_slug: str | None = Header(default=None),
    x_project_slug: str | None = Header(default=None),
) -> dict[str, int]:
    resolved_organization_slug, resolved_project_slug = resolve_otlp_scope(
        organization_slug,
        project_slug,
        x_organization_slug,
        x_project_slug,
    )
    try:
        events = parse_claude_code_otlp_logs(payload, resolved_organization_slug, resolved_project_slug)
        resource_logs = payload.get("resourceLogs", payload.get("resource_logs", [])) if isinstance(payload, dict) else []
        _log_raw(f"telemetry-aio otlp logs batch received resourceLogs={len(resource_logs)} parsed={len(events)}")
        _log_raw(
            f"\n{'='*80}\n"
            f"telemetry-aio RAW OTLP LOGS PAYLOAD\n"
            f"  org={resolved_organization_slug} project={resolved_project_slug}\n"
            f"  raw_payload={json.dumps(payload, indent=2, default=str)}\n"
            f"{'='*80}"
        )
        for i, ev in enumerate(events):
            _log_raw(
                f"  parsed_event[{i}]: source={ev.source} type={ev.event_type} model={ev.model} "
                f"user={ev.user_email} prompt_tokens={ev.prompt_tokens} completion_tokens={ev.completion_tokens} "
                f"cost_usd={ev.cost_usd}"
            )
        if not events and resource_logs:
            first_resource_log = resource_logs[0] if isinstance(resource_logs[0], dict) else {}
            scope_logs = first_resource_log.get("scopeLogs", first_resource_log.get("scope_logs", [])) if isinstance(first_resource_log, dict) else []
            first_scope_log = scope_logs[0] if scope_logs and isinstance(scope_logs[0], dict) else {}
            log_records = first_scope_log.get("logRecords", first_scope_log.get("log_records", [])) if isinstance(first_scope_log, dict) else []
            first_log_record = log_records[0] if log_records and isinstance(log_records[0], dict) else {}
            print(
                "telemetry-aio otlp logs sample "
                f"record_keys={sorted(first_log_record.keys()) if first_log_record else []} "
                f"body_type={type(first_log_record.get('body')).__name__ if first_log_record else 'none'}"
            )
        outcome = ingest_events_batch(db, events, raw_api_key=x_api_key)
        return {"received": len(events), **outcome}
    except AuthorizationError as exc:
        db.rollback()
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except Exception as exc:
        db.rollback()
        print(f"telemetry-aio otlp logs error: {exc!r}")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/otlp/v1/metrics")
@app.post("/v1/metrics")
def ingest_otlp_metrics(
    payload: dict[str, Any] = Body(...),
    organization_slug: str | None = Query(default=None),
    project_slug: str | None = Query(default=None),
    db: Session = Depends(get_db),
    x_api_key: str | None = Header(default=None),
    x_organization_slug: str | None = Header(default=None),
    x_project_slug: str | None = Header(default=None),
) -> dict[str, int]:
    resolved_organization_slug, resolved_project_slug = resolve_otlp_scope(
        organization_slug,
        project_slug,
        x_organization_slug,
        x_project_slug,
    )
    try:
        events = parse_claude_code_otlp_metrics(payload, resolved_organization_slug, resolved_project_slug)
        _log_raw(
            f"\n{'='*80}\n"
            f"telemetry-aio RAW OTLP METRICS PAYLOAD\n"
            f"  org={resolved_organization_slug} project={resolved_project_slug}\n"
            f"  raw_payload={json.dumps(payload, indent=2, default=str)}\n"
            f"  parsed_events={len(events)}\n"
            f"{'='*80}"
        )
        outcome = touch_session_activity_batch(db, events, raw_api_key=x_api_key)
        return {"received": len(events), **outcome}
    except AuthorizationError as exc:
        db.rollback()
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.get("/api/v1/events", response_model=list[RecentEventOut])
def list_events(
    organization_slug: str = Query(default=settings.bootstrap_organization_slug),
    limit: int = Query(default=20, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    event_type: str | None = Query(default=None),
    provider: str | None = Query(default=None),
    source: str | None = Query(default=None),
    user_email: str | None = Query(default=None),
    has_error: bool | None = Query(default=None),
    sort_by: str = Query(default="date"),
    sort_dir: str = Query(default="desc"),
    db: Session = Depends(get_db),
) -> list[RecentEventOut]:
    event_types = [s.strip() for s in event_type.split(",") if s.strip()] if event_type else None
    providers = [s.strip() for s in provider.split(",") if s.strip()] if provider else None
    sources = [s.strip() for s in source.split(",") if s.strip()] if source else None
    return get_recent_events(
        db,
        organization_slug=organization_slug,
        limit=limit,
        offset=offset,
        event_types=event_types,
        providers=providers,
        sources=sources,
        user_email=user_email,
        has_error=has_error,
        sort_by=sort_by if sort_by in ("date", "cost", "tokens", "latency") else "date",
        sort_dir=sort_dir if sort_dir in ("asc", "desc") else "desc",
    )


@app.get("/api/v1/analytics/overview", response_model=OverviewResponse)
def overview(
    organization_slug: str = Query(default=settings.bootstrap_organization_slug),
    range_hours: int = Query(default=24 * 7, ge=1, le=24 * 90),
    db: Session = Depends(get_db),
) -> OverviewResponse:
    return get_overview(db, organization_slug=organization_slug, range_hours=range_hours)


@app.post("/api/v1/reconcile/rebuild", response_model=ReconcileResponse)
def rebuild_aggregates(
    organization_slug: str = Query(default=settings.bootstrap_organization_slug),
    db: Session = Depends(get_db),
) -> ReconcileResponse:
    hourly, daily, budgets = reconcile_organization(db, organization_slug=organization_slug)
    return ReconcileResponse(
        organization_slug=organization_slug,
        rebuilt_hourly_rollups=hourly,
        rebuilt_daily_rollups=daily,
        budget_snapshots_updated=budgets,
    )
