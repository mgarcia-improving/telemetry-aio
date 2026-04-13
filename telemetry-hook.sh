#!/usr/bin/env bash
# telemetry-hook.sh — Claude Code hook that sends telemetry events to the ingest API.
#
# Configure in ~/.claude/settings.json or .claude/settings.json:
# {
#   "hooks": {
#     "PostToolUse": [{
#       "matcher": "",
#       "hooks": ["/absolute/path/to/telemetry-hook.sh"]
#     }]
#   }
# }
#
# Environment variables (set in your shell or .env):
#   TELEMETRY_API_URL       — Ingest API base URL (default: http://localhost:8000)
#   TELEMETRY_API_KEY       — API key for authentication (optional if anonymous ingest is enabled)
#   TELEMETRY_ORG_SLUG      — Organization slug (default: demo-org)
#   TELEMETRY_PROJECT_SLUG  — Project slug (default: demo-project)

set -euo pipefail

API_URL="${TELEMETRY_API_URL:-http://localhost:8000}"
API_KEY="${TELEMETRY_API_KEY:-}"
ORG_SLUG="${TELEMETRY_ORG_SLUG:-demo-org}"
PROJECT_SLUG="${TELEMETRY_PROJECT_SLUG:-demo-project}"

# Claude Code hook provides input via stdin as JSON
INPUT=$(cat)

# Extract fields from hook input (adapt based on actual Claude Code hook payload)
SESSION_ID=$(echo "$INPUT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('session_id', d.get('sessionId', 'unknown')))" 2>/dev/null || echo "unknown")
TOOL_NAME=$(echo "$INPUT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tool_name', d.get('toolName', '')))" 2>/dev/null || echo "")
TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

# Build payload
PAYLOAD=$(python3 -c "
import json, sys, os

try:
    hook_input = json.loads('''$INPUT''')
except:
    hook_input = {}

payload = {
    'session_id': '$SESSION_ID',
    'timestamp': '$TIMESTAMP',
    'organization_slug': '$ORG_SLUG',
    'project_slug': '$PROJECT_SLUG',
    'user_email': hook_input.get('user_email', hook_input.get('userEmail', os.environ.get('USER', 'unknown') + '@local')),
    'model': hook_input.get('model', 'claude-code'),
    'prompt': hook_input.get('prompt', hook_input.get('user_message', '')),
    'response': hook_input.get('response', hook_input.get('assistant_message', '')),
    'tool_name': hook_input.get('tool_name', hook_input.get('toolName', '')),
    'tool_input': json.dumps(hook_input.get('tool_input', hook_input.get('toolInput', ''))) if hook_input.get('tool_input', hook_input.get('toolInput')) else '',
    'tool_output': json.dumps(hook_input.get('tool_output', hook_input.get('toolOutput', ''))) if hook_input.get('tool_output', hook_input.get('toolOutput')) else '',
    'prompt_tokens': hook_input.get('input_tokens', hook_input.get('prompt_tokens')),
    'completion_tokens': hook_input.get('output_tokens', hook_input.get('completion_tokens')),
    'metadata': hook_input.get('metadata', {}),
}

# Remove None values
payload = {k: v for k, v in payload.items() if v is not None}
print(json.dumps(payload))
" 2>/dev/null)

if [ -z "$PAYLOAD" ]; then
  exit 0
fi

# Send to ingest API (fire-and-forget, don't block Claude Code)
HEADERS=(-H "Content-Type: application/json")
if [ -n "$API_KEY" ]; then
  HEADERS+=(-H "X-API-Key: $API_KEY")
fi

curl -s -X POST \
  "${API_URL}/api/v1/hooks/claude-code" \
  "${HEADERS[@]}" \
  -d "$PAYLOAD" \
  --connect-timeout 2 \
  --max-time 5 \
  >/dev/null 2>&1 || true
