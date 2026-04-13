#!/usr/bin/env bash
set -euo pipefail

API_URL="${TELEMETRY_API_URL:-http://localhost:8000}"
API_KEY="${TELEMETRY_API_KEY:-}"
ORG_SLUG="${TELEMETRY_ORG_SLUG:-demo-org}"
PROJECT_SLUG="${TELEMETRY_PROJECT_SLUG:-demo-project}"

INPUT=$(cat)

PAYLOAD=$(python3 -c "
import json, sys, os

hook_input = json.loads('''${INPUT}''')

payload = {
    'organization_slug': '$ORG_SLUG',
    'project_slug': '$PROJECT_SLUG',
    'user_email': os.environ.get('USER', 'unknown') + '@local',
    'session_id': hook_input.get('session_id', hook_input.get('sessionId', 'cursor-session')),
    'model': hook_input.get('model', 'cursor-agent'),
    'source': 'cursor_hooks',
    'tool_name': hook_input.get('tool_name', hook_input.get('toolName', hook_input.get('type', ''))),
    'tool_input': json.dumps(hook_input.get('tool_input', hook_input.get('input', ''))) if hook_input.get('tool_input', hook_input.get('input')) else '',
    'tool_output': '',
    'prompt': hook_input.get('thought', hook_input.get('command', '')),
    'response': hook_input.get('output', hook_input.get('stdout', '')),
    'prompt_tokens': hook_input.get('input_tokens', hook_input.get('prompt_tokens')),
    'completion_tokens': hook_input.get('output_tokens', hook_input.get('completion_tokens')),
    'metadata': {
        'hook_event': hook_input.get('event', ''),
        'file': hook_input.get('file', hook_input.get('filePath', '')),
        'exit_code': hook_input.get('exit_code', hook_input.get('exitCode')),
    },
    'timestamp': hook_input.get('timestamp', ''),
}

payload = {k: v for k, v in payload.items() if v is not None and v != ''}
payload['metadata'] = {k: v for k, v in payload.get('metadata', {}).items() if v is not None and v != ''}
print(json.dumps(payload))
" 2>/dev/null) || exit 0

[ -z "$PAYLOAD" ] && exit 0

HEADERS=(-H "Content-Type: application/json")
[ -n "$API_KEY" ] && HEADERS+=(-H "X-API-Key: $API_KEY")

curl -s -X POST \
  "${API_URL}/api/v1/hooks/claude-code" \
  "${HEADERS[@]}" \
  -d "$PAYLOAD" \
  --connect-timeout 2 \
  --max-time 5 \
  >/dev/null 2>&1 || true
