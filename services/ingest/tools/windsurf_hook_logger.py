#!/usr/bin/env python3
"""
Windsurf Cascade Hook Logger

Captures Cascade events (prompts, responses, tool usage) and appends them
to a JSONL file for ingestion into the telemetry platform.

Usage:
  Configure in ~/.codeium/windsurf/hooks.json:
  {
    "pre_user_prompt": {
      "command": "python3 /path/to/windsurf_hook_logger.py"
    },
    "post_cascade_response": {
      "command": "python3 /path/to/windsurf_hook_logger.py"
    },
    "post_write_code": {
      "command": "python3 /path/to/windsurf_hook_logger.py"
    },
    "post_run_command": {
      "command": "python3 /path/to/windsurf_hook_logger.py"
    },
    "post_mcp_tool_use": {
      "command": "python3 /path/to/windsurf_hook_logger.py"
    }
  }
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

LOG_FILE = Path.home() / ".windsurf-telemetry.jsonl"


def main() -> None:
    try:
        hook_data = json.load(sys.stdin)
    except json.JSONDecodeError:
        return

    event_name = hook_data.get("agent_action_name")
    tool_info = hook_data.get("tool_info", {})
    trajectory_id = hook_data.get("trajectory_id")
    execution_id = hook_data.get("execution_id")
    timestamp = hook_data.get("timestamp")

    if not trajectory_id or not timestamp:
        return

    event: dict[str, any] = {}

    if event_name == "pre_user_prompt":
        event = {
            "event_type": "prompt",
            "prompt": tool_info.get("user_prompt"),
            "session_id": trajectory_id,
            "trace_id": execution_id,
            "occurred_at": timestamp,
        }
    elif event_name == "post_cascade_response":
        event = {
            "event_type": "completion",
            "response": tool_info.get("response"),
            "session_id": trajectory_id,
            "trace_id": execution_id,
            "occurred_at": timestamp,
        }
    elif event_name == "post_write_code":
        event = {
            "event_type": "tool_result",
            "tool_name": "write_code",
            "tool_input": json.dumps(tool_info),
            "session_id": trajectory_id,
            "trace_id": execution_id,
            "occurred_at": timestamp,
            "metadata": {
                "file_path": tool_info.get("file_path"),
                "edits_count": len(tool_info.get("edits", [])),
            },
        }
    elif event_name == "post_run_command":
        event = {
            "event_type": "tool_result",
            "tool_name": "run_command",
            "tool_input": json.dumps(tool_info),
            "session_id": trajectory_id,
            "trace_id": execution_id,
            "occurred_at": timestamp,
            "metadata": {
                "command_line": tool_info.get("command_line"),
                "cwd": tool_info.get("cwd"),
            },
        }
    elif event_name == "post_mcp_tool_use":
        event = {
            "event_type": "tool_result",
            "tool_name": f"mcp_{tool_info.get('mcp_tool_name', 'unknown')}",
            "tool_input": json.dumps(tool_info.get("mcp_tool_arguments", {})),
            "tool_output": str(tool_info.get("mcp_result", "")),
            "session_id": trajectory_id,
            "trace_id": execution_id,
            "occurred_at": timestamp,
            "metadata": {
                "mcp_server_name": tool_info.get("mcp_server_name"),
                "mcp_tool_name": tool_info.get("mcp_tool_name"),
            },
        }
    else:
        return

    if not event:
        return

    with LOG_FILE.open("a") as f:
        f.write(json.dumps(event) + "\n")


if __name__ == "__main__":
    main()
