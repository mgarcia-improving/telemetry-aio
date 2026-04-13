# Windsurf Telemetry - Quick Start

## ✅ Setup Complete!

Windsurf hooks are configured at: `~/.codeium/windsurf/hooks.json`
After creating or changing hooks, fully restart Windsurf (`Cmd+Q` and reopen) so hooks are reloaded.

## 🚀 Start Monitoring (3 terminals)

### Terminal 1: Ingest Service

```bash
cd /Users/santiagovallejo/repos/telemetry-aio

# First time only
python3 -m venv .venv

source .venv/bin/activate

# First time only
pip install -e ./services/ingest

uvicorn app.main:app --reload --app-dir services/ingest
```

### Terminal 2: JSONL Forwarder

```bash
cd /Users/santiagovallejo/repos/telemetry-aio
source .venv/bin/activate
python services/ingest/tools/jsonl_forwarder.py \
  --file ~/.windsurf-telemetry.jsonl \
  --ingest-url http://localhost:8000/api/v1/events \
  --organization demo-org \
  --project windsurf-personal \
  --user-email santiago@example.com \
  --provider codeium \
  --source windsurf_hooks \
  --model windsurf-cascade \
  --follow
```

### Terminal 3: Web Dashboard

```bash
cd /Users/santiagovallejo/repos/telemetry-aio
npm run dev:web
```

Then open: **http://localhost:3000/dashboard?org=demo-org**

## 📊 What You'll See

Every time you use Cascade in Windsurf:

- ✅ Your prompts are captured
- ✅ Cascade responses are logged
- ✅ Tool usage is tracked (file edits, commands, MCP)
- ✅ Events appear in the dashboard in real-time

## 🔍 Verify It's Working

1. **Check the log file:**

   ```bash
   tail -f ~/.windsurf-telemetry.jsonl
   ```

2. **Use Cascade in Windsurf** - ask it anything!

3. **Watch the forwarder output** - you'll see events being sent

4. **Refresh the dashboard** - events should appear

## 📝 Files Created

- `~/.codeium/windsurf/hooks.json` - Hook configuration
- `~/.windsurf-telemetry.jsonl` - Event log (grows over time)
- `~/.windsurf-transcript-debug.jsonl` - Transcript debug data

## 🛠️ Troubleshooting

**No events appearing?**

1. Check hooks file exists: `cat ~/.codeium/windsurf/hooks.json`
2. Verify log file is being written: `ls -lh ~/.windsurf-telemetry.jsonl`
3. Test manually: Use Cascade, then check `tail ~/.windsurf-telemetry.jsonl`

**Forwarder errors?**

- Make sure ingest service is running: `curl http://localhost:8000/health`
- Check the log file path is correct

**Dashboard empty?**

- Verify you're on the right org: `/dashboard?org=demo-org`
- Check browser console for errors

## 📚 Full Documentation

See [WINDSURF_SETUP.md](./WINDSURF_SETUP.md) for complete details.
