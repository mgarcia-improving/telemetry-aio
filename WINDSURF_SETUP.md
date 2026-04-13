# Windsurf Telemetry Setup Guide

This guide explains how to capture and monitor your Windsurf Cascade usage using the telemetry-aio platform.

## Overview

Windsurf telemetry uses **Cascade Hooks** to capture events in real-time:

- User prompts
- Cascade responses
- Tool usage (file edits, commands, MCP calls)
- Full conversation transcripts (for token/cost analysis)

Events are logged to a local JSONL file, then forwarded to the telemetry platform for visualization.

## Quick Start

### 1. Run the setup script

```bash
cd /Users/santiagovallejo/repos/telemetry-aio
./services/ingest/tools/setup_windsurf_hooks.sh
```

This creates `~/.codeium/windsurf/hooks.json` with the correct paths.
After creating or changing hooks, fully restart Windsurf (`Cmd+Q` and reopen) so hooks are reloaded.

### 2. Start the ingest service

```bash
cd /Users/santiagovallejo/repos/telemetry-aio

# First time only
python3 -m venv .venv

# Activate virtual environment
source .venv/bin/activate

# First time only
pip install -e ./services/ingest

# Start FastAPI server
uvicorn app.main:app --reload --app-dir services/ingest
```

The service will run at `http://localhost:8000`.

### 3. Start the JSONL forwarder

In a new terminal:

```bash
cd /Users/santiagovallejo/repos/telemetry-aio

source .venv/bin/activate

python services/ingest/tools/jsonl_forwarder.py \
  --file ~/.windsurf-telemetry.jsonl \
  --ingest-url http://localhost:8000/api/v1/events \
  --organization demo-org \
  --project windsurf-personal \
  --user-email you@example.com \
  --provider codeium \
  --source windsurf_hooks \
  --model windsurf-cascade \
  --follow
```

### 4. Start the web dashboard

In another terminal:

```bash
cd /Users/santiagovallejo/repos/telemetry-aio

npm run dev:web
```

Open `http://localhost:3000/dashboard?org=demo-org` to view your telemetry.

### 5. Use Windsurf normally

All Cascade conversations will be automatically captured and appear in the dashboard!

## What Gets Captured

### Events logged to `~/.windsurf-telemetry.jsonl`:

- **Prompts** (`pre_user_prompt`): Full text of your prompts
- **Responses** (`post_cascade_response`): Cascade's response text
- **File edits** (`post_write_code`): Which files were modified
- **Commands** (`post_run_command`): Terminal commands executed
- **MCP tools** (`post_mcp_tool_use`): External tool calls

### Transcript data logged to `~/.windsurf-transcript-debug.jsonl`:

- Full conversation history
- Detailed step-by-step execution
- **Potentially includes token counts and costs** (structure varies by Windsurf version)

## Analyzing Token/Cost Data

The `windsurf_transcript_parser.py` script logs full transcript data for analysis. To inspect:

```bash
# Trigger a Cascade conversation in Windsurf
# Then check the debug log:
cat ~/.windsurf-transcript-debug.jsonl | jq '.'
```

Look for fields like:

- `tokens_used`, `input_tokens`, `output_tokens`
- `cost`, `credits_used`
- `model`, `provider`

If found, you can enhance the parser to extract and merge this data with events.

## Dashboard Features

Once events are flowing, you'll see:

- **Provider breakdown**: Windsurf usage alongside Claude, Codex, etc.
- **Recent events**: Prompts, responses, and tool usage
- **Filters**: Filter by provider=Windsurf, source=Windsurf Hooks
- **Sessions**: Conversations grouped by `trajectory_id`
- **Cost tracking**: If token/cost data is available in transcripts

## Troubleshooting

### Hooks not firing

1. Check hooks file exists: `cat ~/.codeium/windsurf/hooks.json`
2. Verify script paths are absolute
3. Test script manually: `echo '{"agent_action_name":"pre_user_prompt","tool_info":{"user_prompt":"test"},"trajectory_id":"test","timestamp":"2026-01-01T00:00:00Z"}' | python3 services/ingest/tools/windsurf_hook_logger.py`
4. Check log file: `tail -f ~/.windsurf-telemetry.jsonl`

### Events not appearing in dashboard

1. Verify ingest service is running: `curl http://localhost:8000/health`
2. Check forwarder is running and following the file
3. Look for errors in forwarder output
4. Verify organization slug matches: `/dashboard?org=demo-org`

### No token counts

Token/cost data depends on Windsurf's transcript format, which may vary by version. Check `~/.windsurf-transcript-debug.jsonl` to see what's available.

## Advanced Configuration

### Custom organization/project

Edit the forwarder command to use your org/project:

```bash
--organization your-org \
--project your-project \
```

### Multiple users

Each user should run their own forwarder with their email:

```bash
--user-email alice@example.com
```

### Disable specific hooks

Remove unwanted hooks from `~/.codeium/windsurf/hooks.json`. For example, to only capture prompts and responses:

```json
{
  "hooks": {
    "pre_user_prompt": [
      {
        "command": "python3 /path/to/windsurf_hook_logger.py"
      }
    ],
    "post_cascade_response": [
      {
        "command": "python3 /path/to/windsurf_hook_logger.py"
      }
    ]
  }
}
```

## Files Created

- `~/.codeium/windsurf/hooks.json` - Windsurf hooks configuration
- `~/.windsurf-telemetry.jsonl` - Event log (appended by hooks)
- `~/.windsurf-transcript-debug.jsonl` - Transcript debug log (for token analysis)

## Next Steps

- **Token tracking**: Inspect transcript structure and enhance parser
- **Cost estimation**: Add pricing table for model-based cost calculation
- **Team analytics**: Use Windsurf Analytics API for team-wide metrics
- **Automation**: Run forwarder as a background service (systemd/launchd)

## Support

For issues or questions:

1. Check the main [README.md](./README.md)
2. Review [RUNNING_THE_APP.md](./RUNNING_THE_APP.md)
3. Inspect hook script logs for errors
