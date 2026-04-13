#!/bin/bash
# Setup script for Windsurf Cascade Hooks telemetry
# This script creates the hooks.json configuration file with absolute paths

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOKS_DIR="$HOME/.codeium/windsurf"
HOOKS_FILE="$HOOKS_DIR/hooks.json"

echo "Setting up Windsurf Cascade Hooks for telemetry..."
echo

# Create hooks directory if it doesn't exist
mkdir -p "$HOOKS_DIR"

# Create hooks.json with absolute paths
cat > "$HOOKS_FILE" << EOF
{
  "hooks": {
    "pre_user_prompt": [
      {
        "command": "python3 $SCRIPT_DIR/windsurf_hook_logger.py"
      }
    ],
    "post_cascade_response": [
      {
        "command": "python3 $SCRIPT_DIR/windsurf_hook_logger.py"
      }
    ],
    "post_write_code": [
      {
        "command": "python3 $SCRIPT_DIR/windsurf_hook_logger.py"
      }
    ],
    "post_run_command": [
      {
        "command": "python3 $SCRIPT_DIR/windsurf_hook_logger.py"
      }
    ],
    "post_mcp_tool_use": [
      {
        "command": "python3 $SCRIPT_DIR/windsurf_hook_logger.py"
      }
    ],
    "post_cascade_response_with_transcript": [
      {
        "command": "python3 $SCRIPT_DIR/windsurf_transcript_parser.py"
      }
    ]
  }
}
EOF

echo "✓ Created hooks configuration at: $HOOKS_FILE"
echo
echo "Hooks will log events to: ~/.windsurf-telemetry.jsonl"
echo "Transcript debug logs will be written to: ~/.windsurf-transcript-debug.jsonl"
echo
echo "Next steps:"
echo "1. Start the ingest service:"
echo "   uvicorn app.main:app --reload --app-dir services/ingest"
echo
echo "2. Start the JSONL forwarder:"
echo "   python services/ingest/tools/jsonl_forwarder.py \\"
echo "     --file ~/.windsurf-telemetry.jsonl \\"
echo "     --ingest-url http://localhost:8000/api/v1/events \\"
echo "     --organization demo-org \\"
echo "     --project windsurf-personal \\"
echo "     --user-email you@example.com \\"
echo "     --provider codeium \\"
echo "     --source windsurf_hooks \\"
echo "     --model windsurf-cascade \\"
echo "     --follow"
echo
echo "3. Use Windsurf normally - all Cascade events will be captured!"
echo
