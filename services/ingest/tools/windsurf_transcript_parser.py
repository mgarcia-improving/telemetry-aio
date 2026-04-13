#!/usr/bin/env python3
"""
Windsurf Transcript Parser

Parses Windsurf Cascade transcript files to extract token counts and cost data.
This is a discovery script - run it to inspect the transcript structure and
identify where token/cost information is stored.

Usage:
  Configure in ~/.codeium/windsurf/hooks.json:
  {
    "post_cascade_response_with_transcript": {
      "command": "python3 /path/to/windsurf_transcript_parser.py"
    }
  }
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

LOG_FILE = Path.home() / ".windsurf-transcript-debug.jsonl"


def main() -> None:
    try:
        hook_data = json.load(sys.stdin)
    except json.JSONDecodeError:
        return

    transcript_path_str = hook_data.get("tool_info", {}).get("transcript_path")
    if not transcript_path_str:
        return

    transcript_path = Path(transcript_path_str)
    if not transcript_path.exists():
        return

    trajectory_id = hook_data.get("trajectory_id")
    timestamp = hook_data.get("timestamp")

    with transcript_path.open() as f:
        for line in f:
            try:
                step = json.loads(line)
                
                with LOG_FILE.open("a") as debug_f:
                    debug_f.write(
                        json.dumps(
                            {
                                "trajectory_id": trajectory_id,
                                "timestamp": timestamp,
                                "step_type": step.get("type"),
                                "step_status": step.get("status"),
                                "step_data": step,
                            }
                        )
                        + "\n"
                    )
            except json.JSONDecodeError:
                continue


if __name__ == "__main__":
    main()
