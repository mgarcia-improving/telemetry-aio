from __future__ import annotations

import argparse
import json
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

import httpx


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", required=True)
    parser.add_argument("--ingest-url", required=True)
    parser.add_argument("--api-key")
    parser.add_argument("--organization", required=True)
    parser.add_argument("--project", required=True)
    parser.add_argument("--user-email", required=True)
    parser.add_argument("--user-display-name")
    parser.add_argument("--provider", default="anthropic")
    parser.add_argument("--source", default="jsonl_forwarder")
    parser.add_argument("--model", default="claude-3-7-sonnet")
    parser.add_argument("--follow", action="store_true")
    parser.add_argument("--poll-interval", type=float, default=1.0)
    return parser.parse_args()


def read_line_payload(line: str) -> dict[str, Any] | None:
    line = line.strip()
    if not line:
        return None
    try:
        payload = json.loads(line)
    except json.JSONDecodeError:
        return None
    return payload if isinstance(payload, dict) else None


def coalesce(*values: Any) -> Any:
    for value in values:
        if value not in (None, ""):
            return value
    return None


def resolve_timestamp(payload: dict[str, Any]) -> str:
    raw_timestamp = coalesce(payload.get("occurred_at"), payload.get("timestamp"), payload.get("created_at"))
    if isinstance(raw_timestamp, str):
        return raw_timestamp
    return datetime.now(UTC).isoformat()


def build_event(args: argparse.Namespace, payload: dict[str, Any]) -> dict[str, Any]:
    prompt_tokens = coalesce(payload.get("prompt_tokens"), payload.get("input_tokens"))
    completion_tokens = coalesce(payload.get("completion_tokens"), payload.get("output_tokens"))
    total_tokens = coalesce(payload.get("total_tokens"), payload.get("tokens_total"))
    if total_tokens is None and isinstance(prompt_tokens, int) and isinstance(completion_tokens, int):
        total_tokens = prompt_tokens + completion_tokens

    return {
        "external_id": coalesce(payload.get("id"), payload.get("event_id"), payload.get("external_id")),
        "organization_slug": args.organization,
        "project_slug": args.project,
        "provider": coalesce(payload.get("provider"), args.provider),
        "source": coalesce(payload.get("source"), args.source),
        "event_type": coalesce(payload.get("event_type"), payload.get("type"), "completion"),
        "model": coalesce(payload.get("model"), args.model),
        "session_id": coalesce(payload.get("session_id"), payload.get("conversation_id"), payload.get("trace_id"), str(uuid4())),
        "trace_id": coalesce(payload.get("trace_id"), payload.get("request_id"), str(uuid4())),
        "user_email": coalesce(payload.get("user_email"), args.user_email),
        "user_display_name": coalesce(payload.get("user_display_name"), args.user_display_name),
        "prompt": coalesce(payload.get("prompt"), payload.get("input"), payload.get("request")),
        "response": coalesce(payload.get("response"), payload.get("output"), payload.get("completion")),
        "prompt_tokens": prompt_tokens,
        "completion_tokens": completion_tokens,
        "total_tokens": total_tokens,
        "cost_usd": coalesce(payload.get("cost_usd"), payload.get("cost")),
        "latency_ms": coalesce(payload.get("latency_ms"), payload.get("latency")),
        "error_message": coalesce(payload.get("error_message"), payload.get("error")),
        "metadata": payload.get("metadata") if isinstance(payload.get("metadata"), dict) else {},
        "tool_name": coalesce(payload.get("tool_name"), payload.get("tool")),
        "tool_input": coalesce(payload.get("tool_input"), payload.get("tool_args")),
        "tool_output": payload.get("tool_output"),
        "occurred_at": resolve_timestamp(payload),
        "received_at": datetime.now(UTC).isoformat(),
        "raw_payload": payload,
    }


def post_event(ingest_url: str, api_key: str | None, payload: dict[str, Any]) -> None:
    headers = {"content-type": "application/json"}
    if api_key:
        headers["x-api-key"] = api_key

    with httpx.Client(timeout=15.0) as client:
        response = client.post(ingest_url, headers=headers, json=payload)
        response.raise_for_status()


def forward_existing(path: Path, args: argparse.Namespace) -> int:
    sent = 0
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            payload = read_line_payload(line)
            if not payload:
                continue
            post_event(args.ingest_url, args.api_key, build_event(args, payload))
            sent += 1
    return sent


def follow_file(path: Path, args: argparse.Namespace) -> None:
    with path.open("r", encoding="utf-8") as handle:
        handle.seek(0, 2)
        while True:
            line = handle.readline()
            if not line:
                time.sleep(args.poll_interval)
                continue
            payload = read_line_payload(line)
            if not payload:
                continue
            post_event(args.ingest_url, args.api_key, build_event(args, payload))


def main() -> int:
    args = parse_args()
    path = Path(args.file)
    if not path.exists():
        raise SystemExit(f"File not found: {path}")

    sent = forward_existing(path, args)
    print(f"Forwarded {sent} existing events from {path}")

    if args.follow:
        follow_file(path, args)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
