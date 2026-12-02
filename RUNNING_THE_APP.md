# Running telemetry-aio

This guide explains what the app does, how to run it locally, how the pieces fit together, and how to send telemetry into it.

For the project overview, MVP scope, and the minimum environment-variable reference, see [README.md](README.md).

## What is in this repo

- `apps/web`
  - Next.js dashboard and auth screens.
  - Reads live analytics from the ingest API.
  - Falls back to demo data if the API is unavailable.
- `services/ingest`
  - FastAPI ingestion service.
  - Stores raw and normalized telemetry events.
  - Builds overview analytics, recent events, and budget rollups.
- `packages/shared`
  - Shared TypeScript contracts and Zod validation used by the web app.
- `supabase/schema.sql`
  - Postgres schema and Supabase auth-to-public user sync triggers.

## How the app works

### High-level flow

1. A client or collector sends an event to the ingest API.
2. The ingest service validates the event and resolves the org, project, user, provider, and session.
3. The service stores:
   - a raw copy in `events_raw`
   - a normalized copy in `events_normalized`
4. The service rebuilds rollups and budget snapshots.
5. The web dashboard requests:
   - `GET /api/v1/analytics/overview`
   - `GET /api/v1/events`
6. The dashboard renders live usage, spend, latency, errors, providers, budgets, and recent events.

### Authentication flow

- The auth page sends a Supabase magic link.
- The user opens the link and lands on `/auth/callback`.
- The callback page finalizes the browser session and redirects to `/dashboard`.
- If Supabase is not configured, auth is disabled, but the dashboard preview still works.

### Data modes in the dashboard

- **Live mode**
  - The web app can reach the ingest API and parse the API response successfully.
- **Demo mode**
  - The ingest API is unreachable or returns invalid data.
  - The dashboard uses built-in sample data so the UI is still viewable.

## Two ways to run the project

### Option 1: Fast local setup

Use this if you want to develop quickly.

- Web app on `http://localhost:3000`
- Ingest API on `http://localhost:8000`
- SQLite for the ingest database
- Supabase optional

This is the easiest way to start.

### Option 2: Full Supabase-backed setup

Use this if you want the app closer to production behavior.

- Supabase Postgres as the ingest database
- Supabase Auth for magic-link login
- `supabase/schema.sql` applied to the same database
- Auth users automatically synced into the public `users` table

This is the best option for shared environments and real auth/database integration.

## Requirements

- Node.js `>=20`
- npm `>=10`
- Python `>=3.11`
- A virtual environment for Python dependencies
- Optional Supabase project for auth and Postgres

## Quick start

### 1. Install web and shared package dependencies

From the repo root:

```bash
npm install
```

### 2. Create environment files

From the repo root:

```bash
cp apps/web/.env.example apps/web/.env.local
cp services/ingest/.env.example services/ingest/.env
```

Notes:

- The root `.env.example` is only a convenience reference.
- The web app reads `apps/web/.env.local`.
- The ingest service is typically started with `services/ingest/.env`.

### 3. Create the Python environment and install the ingest service

From the repo root:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ./services/ingest
```

### 4. Start the ingest API

In one terminal, from the repo root:

```bash
source .venv/bin/activate
uvicorn app.main:app --reload --app-dir services/ingest --env-file services/ingest/.env
```

The API will be available at:

- `http://localhost:8000/health`
- `http://localhost:8000/api/v1/events`
- `http://localhost:8000/api/v1/analytics/overview`

### 5. Start the web app

In a second terminal, from the repo root:

```bash
npm run dev:web
```

The web app will be available at:

- `http://localhost:3000`
- `http://localhost:3000/auth`
- `http://localhost:3000/dashboard`

### 6. Confirm everything is working

Open `http://localhost:3000/dashboard`.

Expected behavior:

- If the ingest API is reachable, you should see **Live ingest service connected**.
- If the ingest API is not reachable, you should see **Demo data fallback active**.
- On startup, the ingest service seeds a default org/project/user/API key based on the ingest environment variables.

## Environment variables

## Web: `apps/web/.env.local`

- `NEXT_PUBLIC_APP_URL`
  - Public app URL.
  - Used for auth redirects.
  - Local default: `http://localhost:3000`
- `NEXT_PUBLIC_INGEST_API_URL`
  - Base URL for the FastAPI service.
  - Local default: `http://localhost:8000`
- `NEXT_PUBLIC_SUPABASE_URL`
  - Supabase project URL.
  - Required only if you want magic-link auth.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - Supabase anon key.
  - Required only if you want magic-link auth.

If the two Supabase variables are missing:

- the auth page stays visible
- the auth action is disabled
- the dashboard can still be opened directly

## Ingest: `services/ingest/.env`

- `DATABASE_URL`
  - Database connection string.
  - Local default: `sqlite:///./telemetry.db`
- `TELEMETRY_CORS_ORIGINS`
  - Allowed frontend origins.
  - Local default: `http://localhost:3000`
- `TELEMETRY_API_KEY_SALT`
  - Salt used for API key hashing.
  - Replace this in any non-demo environment.
- `TELEMETRY_ALLOW_ANONYMOUS_INGEST`
  - If `true`, events can be posted without an API key.
  - Good for local development.
- `TELEMETRY_BOOTSTRAP_API_KEY`
  - Demo API key created at startup.
- `TELEMETRY_BOOTSTRAP_ORGANIZATION_SLUG`
  - Default seeded organization slug.
- `TELEMETRY_BOOTSTRAP_ORGANIZATION_NAME`
  - Default seeded organization name.
- `TELEMETRY_BOOTSTRAP_PROJECT_SLUG`
  - Default seeded project slug.
- `TELEMETRY_BOOTSTRAP_PROJECT_NAME`
  - Default seeded project name.
- `TELEMETRY_BOOTSTRAP_USER_EMAIL`
  - Default seeded user email.
- `TELEMETRY_BOOTSTRAP_USER_DISPLAY_NAME`
  - Default seeded user display name.
- `TELEMETRY_BOOTSTRAP_BUDGET_USD`
  - Default seeded budget for the bootstrap project.

## Important local setup note

If you run the ingest service with SQLite and the web app with Supabase auth enabled, that is fine for local UI/auth testing.

But the auth-to-public-user sync in `supabase/schema.sql` only matters when:

- your ingest service uses Postgres
- and `DATABASE_URL` points at the same database where you applied `supabase/schema.sql`

## What starts automatically

When the FastAPI service starts, it initializes the database and seeds defaults.

With the default local ingest env, that means you get:

- organization: `demo-org`
- project: `demo-project`
- user: `demo@example.com`
- API key: `demo-key`

## Test the API manually

With the default local settings, you can post a sample event right away.

If `TELEMETRY_ALLOW_ANONYMOUS_INGEST=true`, the `x-api-key` header is optional.

```bash
curl -X POST http://localhost:8000/api/v1/events \
  -H "content-type: application/json" \
  -H "x-api-key: demo-key" \
  -d '{
    "organization_slug": "demo-org",
    "project_slug": "demo-project",
    "provider": "anthropic",
    "source": "claude_code_cli",
    "event_type": "completion",
    "model": "claude-3-7-sonnet",
    "session_id": "session-demo-1",
    "trace_id": "trace-demo-1",
    "user_email": "demo@example.com",
    "user_display_name": "Demo User",
    "prompt": "Summarize this repository",
    "response": "telemetry-aio is a monorepo for LLM telemetry ingestion and visualization.",
    "prompt_tokens": 120,
    "completion_tokens": 45,
    "total_tokens": 165,
    "cost_usd": 0.02,
    "latency_ms": 840,
    "metadata": {
      "origin": "manual-test"
    },
    "occurred_at": "2026-04-08T18:00:00Z"
  }'
```

Then refresh `http://localhost:3000/dashboard?org=demo-org`.

## Ingest API endpoints

- `GET /health`
  - Basic health check.
- `POST /api/v1/events`
  - Creates a telemetry event.
- `GET /api/v1/events`
  - Returns recent events for an organization.
- `GET /api/v1/analytics/overview`
  - Returns summary cards, chart points, provider breakdown, and budgets.
- `POST /api/v1/reconcile/rebuild`
  - Rebuilds aggregates for an organization.

## How to use the collectors

## Claude CLI wrapper

File:

- `services/ingest/tools/claude_cli_wrapper.py`

What it does:

- runs a command after `--`
- captures stdout and stderr
- measures latency
- tries to extract token and cost metrics from command output
- posts a telemetry event to the ingest API

Example:

```bash
source .venv/bin/activate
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

## JSONL forwarder

File:

- `services/ingest/tools/jsonl_forwarder.py`

What it does:

- reads an existing JSONL file
- maps each line into the telemetry event shape
- posts the result to the ingest API
- can keep following the file with `--follow`

Example:

```bash
source .venv/bin/activate
python services/ingest/tools/jsonl_forwarder.py \
  --file /path/to/events.jsonl \
  --ingest-url http://localhost:8000/api/v1/events \
  --api-key demo-key \
  --organization demo-org \
  --project demo-project \
  --user-email you@example.com \
  --follow
```

## Full Supabase setup

Use this when you want real magic-link auth and a shared Postgres database.

### 1. Create a Supabase project

You will need:

- the project URL
- the anon key
- the Postgres connection string

### 2. Apply the schema

Run the SQL in:

- `supabase/schema.sql`

This creates:

- organizations, users, memberships, projects, sessions, raw events, normalized events, rollups, budgets, and snapshots
- triggers that sync `auth.users` into `public.users`

### 3. Configure Supabase auth

Enable email-based sign-in and make sure your redirect configuration allows the app callback URL.

For local development, the callback path used by the app is:

- `http://localhost:3000/auth/callback`

### 4. Configure the web app

Set these in `apps/web/.env.local`:

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_INGEST_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 5. Configure the ingest service to use Postgres

Set `DATABASE_URL` in `services/ingest/.env` to your Postgres connection string.

If you want auth sync and backend data in the same database, this should point at the same database where `supabase/schema.sql` was applied.

## Useful development commands

From the repo root:

```bash
npm run dev:web
npm run typecheck:shared
npm run typecheck:web
npm run lint:web
```

## Troubleshooting

### The dashboard shows demo data

Check:

- the ingest API is running on port `8000`
- `NEXT_PUBLIC_INGEST_API_URL` points to the correct URL
- the ingest API returns `200` from `/health`

### Posting events returns `403`

Check:

- `TELEMETRY_ALLOW_ANONYMOUS_INGEST`
- whether you sent `x-api-key`
- whether the API key matches the bootstrap key or a stored key

### Magic-link auth is not working

Check:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Supabase email auth is enabled
- the callback URL is allowed in Supabase auth settings

### The web app loads, but no live events appear

Check:

- you posted events for the same organization slug the dashboard is using
- you are opening `/dashboard?org=demo-org` if using the default bootstrap org
- the ingest service is using the database you expect

## Recommended local workflow

- Start the ingest service first.
- Start the web app second.
- Open `/dashboard` and confirm whether you are in live mode or demo mode.
- Post a manual event or use one of the collectors.
- Refresh the dashboard and verify the event appears.

## Summary

If you want the fastest possible start:

1. copy the web and ingest env files
2. install Node dependencies
3. create the Python virtual environment
4. run the ingest API
5. run the web app
6. post a sample event
7. open the dashboard

If you want the full auth-backed version:

1. create a Supabase project
2. apply `supabase/schema.sql`
3. point `DATABASE_URL` to that Postgres database
4. set the Supabase web env vars
5. run the same web and ingest commands
