# telemetry-aio

A multi-user telemetry platform for tracking LLM usage across CLI tools and APIs, with first-class Claude Code support.

## Quick Start

```bash
npm run setup    # creates venv, installs deps, copies env files
npm run dev      # starts both frontend (:3000) and backend (:8000)
```

Visit http://localhost:3000 to open the dashboard.

## Architecture

- `apps/web` — Next.js dashboard with sidebar navigation, events explorer, sessions, and user analytics
- `packages/shared` — shared TypeScript event contracts and Zod schemas
- `services/ingest` — FastAPI ingestion service with OTEL parsing, hooks endpoint, pricing enrichment, and analytics
- `supabase/schema.sql` — Postgres schema for organizations, projects, telemetry events, and budgets

## Pages

| Route | Description |
|-------|-------------|
| `/` | Sign-in (Supabase magic link) |
| `/dashboard` | Overview stats, charts, provider breakdown, recent events |
| `/events` | Filterable event list with inline expandable rows showing raw prompt/response |
| `/sessions` | Grouped sessions with aggregated usage |
| `/users` | Per-user usage breakdown |

## Claude Code Integration

### Option 1: Hooks (Recommended)

Configure Claude Code to send telemetry via hooks. Add to `~/.claude/settings.json` or `.claude/settings.json`:

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "",
        "hooks": ["/absolute/path/to/telemetry-aio/telemetry-hook.sh"]
      }
    ]
  }
}
```

Set environment variables in your shell:

```bash
export TELEMETRY_API_URL=http://localhost:8000
export TELEMETRY_ORG_SLUG=demo-org
export TELEMETRY_PROJECT_SLUG=demo-project
```

### Option 2: OTEL Exporter

Configure Claude Code's OTEL exporter to send to the ingest service:

```
OTEL endpoint: http://localhost:8000/otlp/v1/logs
```

### Option 3: CLI Wrapper

```bash
python services/ingest/tools/claude_cli_wrapper.py \
  --ingest-url http://localhost:8000/api/v1/events \
  --api-key demo-key \
  --organization demo-org \
  --project demo-project \
  --user-email you@example.com \
  --provider anthropic \
  --source claude_code_cli \
  --prompt "Summarize this repository" \
  -- claude --print "Summarize this repository"
```

## Environment Variables

### Web (`apps/web/.env.local`)

| Variable | Default | Required |
|----------|---------|----------|
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | Yes |
| `NEXT_PUBLIC_INGEST_API_URL` | `http://localhost:8000` | Yes |
| `NEXT_PUBLIC_SUPABASE_URL` | — | No (demo mode without) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | — | No (demo mode without) |

### Ingest Service (`services/ingest/.env`)

| Variable | Default | Required |
|----------|---------|----------|
| `DATABASE_URL` | `sqlite:///./telemetry.db` | Yes |
| `TELEMETRY_CORS_ORIGINS` | `http://localhost:3000` | Yes |
| `TELEMETRY_API_KEY_SALT` | — | Yes |
| `TELEMETRY_ALLOW_ANONYMOUS_INGEST` | `true` | No |
| `TELEMETRY_BOOTSTRAP_API_KEY` | `demo-key` | No |
| `TELEMETRY_BOOTSTRAP_ORGANIZATION_SLUG` | `demo-org` | No |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/v1/events` | Ingest single telemetry event |
| `POST` | `/api/v1/hooks/claude-code` | Claude Code hooks ingestion |
| `GET` | `/api/v1/events` | List events with filters |
| `GET` | `/api/v1/analytics/overview` | Dashboard summary |
| `GET` | `/api/v1/sessions` | List sessions with aggregated stats |
| `GET` | `/api/v1/users/usage` | Per-user usage breakdown |
| `POST` | `/otlp/v1/logs` | OpenTelemetry logs ingestion |
| `POST` | `/otlp/v1/metrics` | OpenTelemetry metrics ingestion |
| `GET` | `/health` | Health check |

## Deployment

- **Frontend**: Vercel (Next.js)
- **Backend**: Railway (FastAPI + Uvicorn)
- **Database**: Supabase Postgres or Railway Postgres
- **Auth**: Supabase Auth (magic-link)
