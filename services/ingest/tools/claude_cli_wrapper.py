from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

import httpx


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--ingest-url", required=True)
    parser.add_argument("--api-key")
    parser.add_argument("--organization", required=True)
    parser.add_argument("--project", required=True)
    parser.add_argument("--user-email", required=True)
    parser.add_argument("--user-display-name")
    parser.add_argument("--provider", default="anthropic")
    parser.add_argument("--source", default="claude_code_cli")
    parser.add_argument("--model", default=os.getenv("CLAUDE_MODEL", "claude-3-7-sonnet"))
    parser.add_argument("--session-id", default=str(uuid4()))
    parser.add_argument("--trace-id", default=str(uuid4()))
    parser.add_argument("--external-id")
    parser.add_argument("--prompt")
    parser.add_argument("--prompt-tokens", type=int)
    parser.add_argument("--completion-tokens", type=int)
    parser.add_argument("--total-tokens", type=int)
    parser.add_argument("--cost-usd", type=float)
    parser.add_argument("--metadata", default="{}")
    parser.add_argument("command", nargs=argparse.REMAINDER)
    return parser.parse_args()


def clean_command(command: list[str]) -> list[str]:
    if command and command[0] == "--":
        return command[1:]
    return command


def read_stdin() -> str | None:
    if sys.stdin.isatty():
        return None
    payload = sys.stdin.read()
    return payload if payload else None


def parse_numeric_match(text: str, patterns: list[str], cast: type[int] | type[float]) -> int | float | None:
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            value = match.group(1).replace(",", "")
            return cast(value)
    return None


def extract_usage(stdout: str, stderr: str) -> dict[str, Any]:
    combined = "\n".join(part for part in [stdout, stderr] if part)
    prompt_tokens = parse_numeric_match(
        combined,
        [r"(?:input|prompt)[\s_-]*tokens?\D+(\d[\d,]*)"],
        int,
    )
    completion_tokens = parse_numeric_match(
        combined,
        [r"(?:output|completion)[\s_-]*tokens?\D+(\d[\d,]*)"],
        int,
    )
    total_tokens = parse_numeric_match(
        combined,
        [r"total[\s_-]*tokens?\D+(\d[\d,]*)"],
        int,
    )
    cost_usd = parse_numeric_match(
        combined,
        [r"(?:cost|price)[^\d$]*\$?(\d+(?:\.\d+)?)"],
        float,
    )

    if total_tokens is None and isinstance(prompt_tokens, int) and isinstance(completion_tokens, int):
        total_tokens = prompt_tokens + completion_tokens

    return {
        "prompt_tokens": prompt_tokens,
        "completion_tokens": completion_tokens,
        "total_tokens": total_tokens,
        "cost_usd": cost_usd,
    }


def build_event_payload(args: argparse.Namespace, command: list[str], stdin_payload: str | None, result: subprocess.CompletedProcess[str], latency_ms: float) -> dict[str, Any]:
    try:
        metadata = json.loads(args.metadata)
        if not isinstance(metadata, dict):
            metadata = {"value": metadata}
    except json.JSONDecodeError:
        metadata = {"raw": args.metadata}

    usage = extract_usage(result.stdout, result.stderr)
    prompt_text = args.prompt or (stdin_payload.strip() if stdin_payload else None)
    occurred_at = datetime.now(UTC).isoformat()

    return {
        "external_id": args.external_id,
        "organization_slug": args.organization,
        "project_slug": args.project,
        "provider": args.provider,
        "source": args.source,
        "event_type": "error" if result.returncode else "completion",
        "model": args.model,
        "session_id": args.session_id,
        "trace_id": args.trace_id,
        "user_email": args.user_email,
        "user_display_name": args.user_display_name,
        "prompt": prompt_text,
        "response": result.stdout.strip() or None,
        "prompt_tokens": args.prompt_tokens if args.prompt_tokens is not None else usage["prompt_tokens"],
        "completion_tokens": args.completion_tokens if args.completion_tokens is not None else usage["completion_tokens"],
        "total_tokens": args.total_tokens if args.total_tokens is not None else usage["total_tokens"],
        "cost_usd": args.cost_usd if args.cost_usd is not None else usage["cost_usd"],
        "latency_ms": round(latency_ms, 2),
        "error_message": result.stderr.strip() or (f"Command exited with code {result.returncode}" if result.returncode else None),
        "metadata": {
            **metadata,
            "command": command,
            "cwd": os.getcwd(),
            "exit_code": result.returncode,
        },
        "tool_name": None,
        "tool_input": None,
        "tool_output": None,
        "occurred_at": occurred_at,
        "received_at": occurred_at,
        "raw_payload": {
            "command": command,
            "cwd": os.getcwd(),
            "stdout": result.stdout,
            "stderr": result.stderr,
            "return_code": result.returncode,
            "stdin": stdin_payload,
        },
    }


def post_event(ingest_url: str, api_key: str | None, payload: dict[str, Any]) -> None:
    headers = {"content-type": "application/json"}
    if api_key:
        headers["x-api-key"] = api_key

    with httpx.Client(timeout=15.0) as client:
        response = client.post(ingest_url, headers=headers, json=payload)
        response.raise_for_status()


def main() -> int:
    args = parse_args()
    command = clean_command(args.command)
    if not command:
        raise SystemExit("You must provide a command after --")

    stdin_payload = read_stdin()
    started = time.perf_counter()
    result = subprocess.run(
        command,
        input=stdin_payload,
        text=True,
        capture_output=True,
        check=False,
    )
    latency_ms = (time.perf_counter() - started) * 1000

    if result.stdout:
        sys.stdout.write(result.stdout)
    if result.stderr:
        sys.stderr.write(result.stderr)

    payload = build_event_payload(args, command, stdin_payload, result, latency_ms)
    try:
        post_event(args.ingest_url, args.api_key, payload)
    except Exception as exc:
        sys.stderr.write(f"\ntelemetry-aio failed to post telemetry: {exc}\n")

    return result.returncode


if __name__ == "__main__":
    raise SystemExit(main())
