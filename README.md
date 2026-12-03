# telemetry-aio

A multi-user telemetry platform for tracking LLM usage across CLI tools and APIs, starting with Claude Code and expanding to Codex and Gemini.

## Architecture

- `apps/web` — Next.js dashboard with magic-link authentication flow and telemetry views
- `packages/shared` — shared TypeScript event contracts and provider metadata
- `services/ingest` — FastAPI ingestion service, normalization layer, analytics endpoints, and collector tools
- `supabase/schema.sql` — Postgres schema for organizations, projects, memberships, telemetry events, and budgets

## MVP scope

- Multi-user organizations and project-aware telemetry
- Raw and normalized event storage
- Claude CLI wrapper and JSONL forwarder for local ingestion
- Real-time analytics cards, charts, and recent event views
- Spend-limit visualization without hard enforcement

## Repository layout

- `apps/web` — Next.js dashboard
- `packages/shared` — shared TypeScript contracts
- `services/ingest` — FastAPI ingestion service
- `supabase/` — Postgres schema and migrations

## Local setup

### 1. Install web dependencies

```bash
npm install
```

### 2. Configure environment

Copy `.env.example` into the files you need:

- `apps/web/.env.local`
- `services/ingest/.env`

### 3. Start the web app

```bash
npm run dev:web
```

### 4. Start the ingest service

```bash
python -m venv .venv
source .venv/bin/activate
pip install -e ./services/ingest
uvicorn app.main:app --reload --app-dir services/ingest
```

## Minimum environment variables

### Web

- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_INGEST_API_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Ingest service

- `DATABASE_URL`
- `TELEMETRY_CORS_ORIGINS`
- `TELEMETRY_API_KEY_SALT`

## Claude CLI wrapper example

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

## JSONL forwarder example

```bash
python services/ingest/tools/jsonl_forwarder.py \
  --file /path/to/events.jsonl \
  --ingest-url http://localhost:8000/api/v1/events \
  --api-key demo-key \
  --organization demo-org \
  --project demo-project \
  --user-email you@example.com
```

## Deployment targets

- Vercel for `apps/web`
- Railway for `services/ingest` and Redis
- Supabase for Postgres and magic-link auth
