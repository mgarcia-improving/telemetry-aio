from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

from app.schemas import TelemetryEventIn

CLAUDE_CODE_OTEL_SOURCE = "claude_code_otel"
CLAUDE_CODE_ACTIVE_TIME_METRIC = "claude_code.active_time.total"
OTEL_EVENT_TYPE_MAP = {
    "user_prompt": "prompt",
    "tool_result": "tool_result",
    "tool_decision": "tool_call",
    "api_request": "usage_snapshot",
    "api_error": "error",
}


def parse_claude_code_otlp_logs(
    payload: dict[str, Any],
    organization_slug: str,
    project_slug: str,
) -> list[TelemetryEventIn]:
    events: list[TelemetryEventIn] = []
    for resource_log in payload.get("resourceLogs", payload.get("resource_logs", [])):
        resource = resource_log.get("resource") if isinstance(resource_log, dict) else {}
        resource_attributes = extract_attributes(resource.get("attributes") if isinstance(resource, dict) else [])

        for scope_log in resource_log.get("scopeLogs", resource_log.get("scope_logs", [])):
            scope = scope_log.get("scope") if isinstance(scope_log, dict) else {}
            scope_name = scope.get("name") if isinstance(scope, dict) else None
            scope_version = scope.get("version") if isinstance(scope, dict) else None

            for log_record in scope_log.get("logRecords", scope_log.get("log_records", [])):
                if not isinstance(log_record, dict):
                    continue

                log_attributes = extract_attributes(log_record.get("attributes"))
                body = parse_any_value(log_record.get("body"))
                body_attributes = extract_body_attributes(body)
                attributes = {**resource_attributes, **body_attributes, **log_attributes}
                otel_event_name = normalize_event_name(attributes, body)
                if not otel_event_name:
                    continue

                session_id = coerce_string(attributes.get("session.id") or attributes.get("session_id"))
                user_email = coerce_string(attributes.get("user.email") or attributes.get("user_email"))
                if not session_id or not user_email:
                    continue

                occurred_at = parse_occurred_at(log_record, attributes)
                prompt_tokens = coerce_int(attributes.get("input_tokens"))
                completion_tokens = coerce_int(attributes.get("output_tokens"))
                cache_read_tokens = coerce_int(attributes.get("cache_read_tokens")) or 0
                cache_creation_tokens = coerce_int(attributes.get("cache_creation_tokens")) or 0
                total_tokens = None
                if any(value is not None for value in (prompt_tokens, completion_tokens)):
                    total_tokens = (prompt_tokens or 0) + (completion_tokens or 0) + cache_read_tokens + cache_creation_tokens

                prompt = coerce_string(attributes.get("prompt"))
                response = None
                if otel_event_name == "user_prompt" and prompt is None and isinstance(body, str):
                    prompt = body
                if otel_event_name == "tool_result":
                    response = stringify(body)

                tool_input = attributes.get("tool_input")
                if tool_input is None:
                    tool_input = attributes.get("tool_parameters")

                trace_id = coerce_string(attributes.get("prompt.id") or attributes.get("trace_id"))
                event_sequence = coerce_string(attributes.get("event.sequence"))
                external_id = build_external_id(
                    session_id=session_id,
                    event_name=otel_event_name,
                    event_sequence=event_sequence,
                    prompt_id=trace_id,
                    occurred_at=occurred_at,
                )

                metadata: dict[str, Any] = {
                    "otelAttributes": {key: value for key, value in attributes.items() if value not in (None, "")},
                    "otelScopeName": scope_name,
                    "otelScopeVersion": scope_version,
                }
                if body is not None:
                    metadata["otelBody"] = body
                if log_record.get("severityText"):
                    metadata["otelSeverityText"] = log_record["severityText"]

                events.append(
                    TelemetryEventIn(
                        external_id=external_id,
                        organization_slug=organization_slug,
                        project_slug=project_slug,
                        provider="anthropic",
                        source=CLAUDE_CODE_OTEL_SOURCE,
                        event_type=OTEL_EVENT_TYPE_MAP[otel_event_name],
                        model=coerce_string(attributes.get("model")) or "claude-code",
                        session_id=session_id,
                        trace_id=trace_id,
                        user_email=user_email,
                        user_display_name=coerce_string(attributes.get("user.display_name") or attributes.get("user.name")),
                        prompt=prompt,
                        response=response,
                        prompt_tokens=prompt_tokens,
                        completion_tokens=completion_tokens,
                        total_tokens=total_tokens,
                        cost_usd=coerce_float(attributes.get("cost_usd")),
                        latency_ms=coerce_float(attributes.get("duration_ms")),
                        error_message=coerce_string(attributes.get("error")),
                        metadata=metadata,
                        tool_name=coerce_string(attributes.get("tool_name")),
                        tool_input=stringify(tool_input),
                        tool_output=stringify(attributes.get("tool_output")),
                        occurred_at=occurred_at,
                        raw_payload={
                            "resourceAttributes": resource_attributes,
                            "scopeName": scope_name,
                            "scopeVersion": scope_version,
                            "logRecord": log_record,
                        },
                    ),
                )
    return events


def parse_claude_code_otlp_metrics(
    payload: dict[str, Any],
    organization_slug: str,
    project_slug: str,
) -> list[TelemetryEventIn]:
    events: list[TelemetryEventIn] = []
    for resource_metric in payload.get("resourceMetrics", payload.get("resource_metrics", [])):
        resource = resource_metric.get("resource") if isinstance(resource_metric, dict) else {}
        resource_attributes = extract_attributes(resource.get("attributes") if isinstance(resource, dict) else [])

        for scope_metric in resource_metric.get("scopeMetrics", resource_metric.get("scope_metrics", [])):
            scope = scope_metric.get("scope") if isinstance(scope_metric, dict) else {}
            scope_name = scope.get("name") if isinstance(scope, dict) else None
            scope_version = scope.get("version") if isinstance(scope, dict) else None

            for metric in scope_metric.get("metrics", []):
                if not isinstance(metric, dict) or metric.get("name") != CLAUDE_CODE_ACTIVE_TIME_METRIC:
                    continue

                signal_type, data_points = extract_metric_signal(metric)
                for data_point in data_points:
                    if not isinstance(data_point, dict):
                        continue

                    attributes = {**resource_attributes, **extract_attributes(data_point.get("attributes"))}
                    session_id = coerce_string(attributes.get("session.id") or attributes.get("session_id"))
                    user_email = coerce_string(attributes.get("user.email") or attributes.get("user_email"))
                    if not session_id or not user_email:
                        continue

                    occurred_at = parse_time_unix_nano(data_point.get("timeUnixNano")) or datetime.now(UTC)
                    metric_value = parse_metric_value(data_point)
                    trace_id = coerce_string(attributes.get("prompt.id") or attributes.get("trace_id"))
                    activity_type = coerce_string(attributes.get("type"))
                    external_id = build_external_id(
                        session_id=session_id,
                        event_name=CLAUDE_CODE_ACTIVE_TIME_METRIC,
                        event_sequence=activity_type,
                        prompt_id=trace_id,
                        occurred_at=occurred_at,
                    )

                    events.append(
                        TelemetryEventIn(
                            external_id=external_id,
                            organization_slug=organization_slug,
                            project_slug=project_slug,
                            provider="anthropic",
                            source=CLAUDE_CODE_OTEL_SOURCE,
                            event_type="usage_snapshot",
                            model=coerce_string(attributes.get("model")) or "claude-code",
                            session_id=session_id,
                            trace_id=trace_id,
                            user_email=user_email,
                            user_display_name=coerce_string(attributes.get("user.display_name") or attributes.get("user.name")),
                            metadata={
                                "otelAttributes": {key: value for key, value in attributes.items() if value not in (None, "")},
                                "otelMetricName": metric.get("name"),
                                "otelMetricSignalType": signal_type,
                                "otelMetricValue": metric_value,
                                "otelScopeName": scope_name,
                                "otelScopeVersion": scope_version,
                            },
                            occurred_at=occurred_at,
                            raw_payload={
                                "resourceAttributes": resource_attributes,
                                "scopeName": scope_name,
                                "scopeVersion": scope_version,
                                "metric": metric,
                                "dataPoint": data_point,
                            },
                        ),
                    )
    return events


def extract_attributes(items: Any) -> dict[str, Any]:
    if not isinstance(items, list):
        return {}

    resolved: dict[str, Any] = {}
    for item in items:
        if not isinstance(item, dict):
            continue
        key = item.get("key")
        if not isinstance(key, str) or not key:
            continue
        resolved[key] = parse_any_value(item.get("value"))
    return resolved


def parse_any_value(value: Any) -> Any:
    if not isinstance(value, dict):
        return value
    if "stringValue" in value:
        return value["stringValue"]
    if "boolValue" in value:
        return value["boolValue"]
    if "intValue" in value:
        raw = value["intValue"]
        try:
            return int(raw)
        except (TypeError, ValueError):
            return raw
    if "doubleValue" in value:
        raw = value["doubleValue"]
        try:
            return float(raw)
        except (TypeError, ValueError):
            return raw
    if "bytesValue" in value:
        return value["bytesValue"]
    if "arrayValue" in value:
        array_value = value["arrayValue"]
        values = array_value.get("values", []) if isinstance(array_value, dict) else []
        return [parse_any_value(item) for item in values]
    if "kvlistValue" in value:
        kvlist_value = value["kvlistValue"]
        values = kvlist_value.get("values", []) if isinstance(kvlist_value, dict) else []
        return extract_attributes(values)
    return value


def extract_body_attributes(body: Any) -> dict[str, Any]:
    if not isinstance(body, dict):
        return {}

    resolved: dict[str, Any] = {}

    def visit(prefix: str, value: Any, depth: int) -> None:
        if depth > 3:
            return
        if isinstance(value, dict):
            for key, item in value.items():
                if not isinstance(key, str) or not key:
                    continue
                next_prefix = f"{prefix}.{key}" if prefix else key
                visit(next_prefix, item, depth + 1)
            return
        resolved[prefix] = value

    for key, value in body.items():
        if not isinstance(key, str) or not key:
            continue
        visit(key, value, 0)

    nested_attributes = body.get("attributes")
    if isinstance(nested_attributes, dict):
        for key, value in nested_attributes.items():
            if isinstance(key, str) and key:
                resolved[key] = value

    return resolved


def normalize_event_name(attributes: dict[str, Any], body: Any) -> str | None:
    candidates = [
        attributes.get("event.name"),
        attributes.get("event_name"),
        attributes.get("eventName"),
        attributes.get("name"),
        body if isinstance(body, str) else None,
    ]
    for candidate in candidates:
        if not isinstance(candidate, str) or not candidate:
            continue
        normalized = candidate.strip()
        if normalized.startswith("claude_code."):
            normalized = normalized.split(".", 1)[1]
        if normalized in OTEL_EVENT_TYPE_MAP:
            return normalized
    return None


def parse_occurred_at(log_record: dict[str, Any], attributes: dict[str, Any]) -> datetime:
    event_timestamp = attributes.get("event.timestamp")
    if isinstance(event_timestamp, str):
        try:
            return datetime.fromisoformat(event_timestamp.replace("Z", "+00:00")).astimezone(UTC)
        except ValueError:
            pass

    for field in ("timeUnixNano", "observedTimeUnixNano"):
        raw_value = log_record.get(field)
        if raw_value is None:
            continue
        parsed = parse_time_unix_nano(raw_value)
        if parsed is not None:
            return parsed

    return datetime.now(UTC)


def parse_time_unix_nano(value: Any) -> datetime | None:
    try:
        return datetime.fromtimestamp(int(value) / 1_000_000_000, tz=UTC)
    except (TypeError, ValueError, OSError):
        return None


def extract_metric_signal(metric: dict[str, Any]) -> tuple[str | None, list[Any]]:
    for signal_type in ("sum", "gauge"):
        signal = metric.get(signal_type)
        if not isinstance(signal, dict):
            continue
        data_points = signal.get("dataPoints", signal.get("data_points", []))
        return signal_type, data_points if isinstance(data_points, list) else []
    return None, []


def parse_metric_value(data_point: dict[str, Any]) -> int | float | None:
    for key, parser in (("asInt", coerce_int), ("asDouble", coerce_float), ("value", coerce_float)):
        if key not in data_point:
            continue
        parsed = parser(data_point.get(key))
        if parsed is not None:
            return parsed
    return None


def coerce_string(value: Any) -> str | None:
    if value in (None, ""):
        return None
    if isinstance(value, str):
        return value
    return str(value)


def coerce_int(value: Any) -> int | None:
    if value in (None, ""):
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def coerce_float(value: Any) -> float | None:
    if value in (None, ""):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def stringify(value: Any) -> str | None:
    if value in (None, ""):
        return None
    if isinstance(value, str):
        return value
    try:
        return json.dumps(value, sort_keys=True)
    except TypeError:
        return str(value)


def build_external_id(
    session_id: str,
    event_name: str,
    event_sequence: str | None,
    prompt_id: str | None,
    occurred_at: datetime,
) -> str:
    parts = [session_id, event_name, event_sequence or "", prompt_id or "", occurred_at.isoformat()]
    return ":".join(parts)
