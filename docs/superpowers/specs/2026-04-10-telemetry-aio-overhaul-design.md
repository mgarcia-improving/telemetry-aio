# Telemetry-AIO Complete Overhaul Design Spec

## Overview

Complete overhaul of the telemetry-aio backoffice tool. Frontend rewrite with light theme and sidebar navigation. Backend evolution with Claude Code hooks integration, pricing enrichment, and new endpoints. Single-command startup with zero-config setup.

## Decisions

| Decision | Choice |
|----------|--------|
| Users | Multi-persona (managers, devs, platform engineers) |
| Data capture | Claude Code hooks (post-tool notifications) |
| Auth | Keep Supabase magic link auth, remove landing page |
| Multi-tenancy | Full multi-org, multi-project |
| Layout | Fixed 240px left sidebar navigation |
| Event detail | Inline expandable rows |
| Theme | Light theme (white/slate/teal accent) |
| Sections | Dashboard, Events, Sessions, Users |
| Startup | Single `npm run dev` via concurrently (macOS) |
| Priority data | Raw prompt, raw response, skill detection, cost/request, tokens/request |

## Section 1: Frontend Architecture

### Stack

- Next.js 14 (App Router) — fresh rewrite of `apps/web`
- Tailwind CSS — light theme with slate/gray palette, teal-500 accent
- Recharts for charts
- Lucide icons
- Supabase JS for auth

### Layout Structure

- `app/layout.tsx` — root layout with auth check. Unauthenticated → `/` (sign-in). Authenticated → sidebar shell.
- Sidebar shell: fixed 240px left sidebar with logo, nav links (Dashboard, Events, Sessions, Users), org/project selector at bottom, user avatar.
- Content area: scrollable main area right of sidebar.
- No landing/marketing page. `/` is sign-in, `/dashboard` is the default authenticated route.

### Routes

| Route | Purpose |
|-------|---------|
| `/` | Sign-in (Supabase magic link) |
| `/auth/callback` | Auth redirect handler |
| `/dashboard` | Overview stats, charts, recent events |
| `/events` | Filterable event list with inline expand |
| `/sessions` | Session list grouped by conversation |
| `/users` | Per-user usage breakdown |

### Light Theme Palette

- Backgrounds: white, slate-50, slate-100
- Borders: slate-200
- Text: slate-700 (body), slate-900 (headings)
- Accent: teal-500 (active nav, badges, links)
- Stat cards: white with subtle slate-200 border
- Monospace blocks (prompts/responses): slate-50 background, slate-800 text

## Section 2: Backend Evolution

### Existing — No Changes

- Database schema (all 13 tables)
- OTEL parsing (`otlp.py`)
- Rollup/reconciliation logic
- Existing endpoints (`POST /api/v1/events`, `GET /api/v1/events`, `GET /api/v1/analytics/overview`, `POST /api/v1/reconcile/rebuild`, OTEL endpoints)
- Supabase SQL schema

### New: Claude Code Hooks Endpoint

`POST /api/v1/hooks/claude-code`

- Receives hook payloads from Claude Code's notification/post-tool hooks
- Accepts raw prompt, raw response, tool calls, session context
- Extracts skill name from prompt (regex: `/([a-zA-Z][a-zA-Z0-9_:-]*)`)
- Calculates cost_usd server-side based on model + token counts using pricing table

### New: Pricing Table

Server-side constant mapping: model name → (input_price_per_1M_tokens, output_price_per_1M_tokens).

Models covered (prices as of April 2026, should be kept up to date):
- claude-opus-4-6: $15 / $75
- claude-sonnet-4-6: $3 / $15
- claude-haiku-4-5: $0.80 / $4
- Older models (sonnet-3.5, opus-3, haiku-3, etc.)

Applied during ingestion: if `cost_usd` is null but tokens + model are present, calculate it. Also enriches OTEL events that arrive without pricing.

### New: Sessions List Endpoint

`GET /api/v1/sessions`

- Returns sessions with aggregated stats (total tokens, total cost, event count, duration, user)
- Groups by `session_id`, sorted by most recent activity
- Filters: user_email, date range, project, organization_slug

### New: Users Usage Endpoint

`GET /api/v1/users/usage`

- Returns per-user aggregated usage
- Fields: email, display_name, total_sessions, total_tokens, total_cost, last_active, top_models
- Scoped to organization

## Section 3: Claude Code Hooks Integration

### User Experience

1. User adds hook configuration to Claude Code settings (`~/.claude/settings.json` or project `.claude/settings.json`)
2. Hook fires after each assistant response, POSTs raw data to telemetry ingest API
3. Configure once, forget about it

### Hook Mechanism

A shell script (`telemetry-hook.sh`) that Claude Code calls via its hooks system. We use the `PostToolUse` and `Notification` hook types configured in `.claude/settings.json`.

The script POSTs to `POST /api/v1/hooks/claude-code` with:
- Session ID (from hook environment context)
- Raw conversation content (prompt, response)
- Tool name, tool input, tool output (for PostToolUse hooks)
- Timestamp
- Any available token/model metadata from the hook environment

Note: The exact env vars and payload shape available in Claude Code hooks should be verified during implementation by inspecting the hook execution context.

### Backend Extraction

From hook payloads, the backend extracts:
- Raw user prompt text
- Raw model response text
- Skill name (from `/skill-name` pattern in prompt)
- Tool names used (Read, Edit, Bash, etc.)
- Model name
- Token counts (if available)
- Cost (calculated server-side from model + tokens)

### Setup Flow

1. Run `npm run dev` to start the app
2. Copy hook config snippet from Settings page or README
3. Paste into Claude Code settings
4. Events start flowing

### Deduplication

OTEL exporter remains as secondary source. Events deduplicated via the existing `idempotency_key` mechanism (unique constraint on `events_raw.idempotency_key`). Hook events generate an idempotency key from session_id + event content hash, preventing duplicates when both hooks and OTEL are active.

## Section 4: Event Detail & Data Display

### Event List Row (Collapsed)

```
[skill badge] [prompt preview ~80 chars] [tokens] [cost] [timestamp] [expand arrow]
```

- Skill badge: teal pill for skills (`/commit`, `/review-pr`), purple pill for `prompt`, orange for `error`
- No skill detected → shows event_type as badge
- Tokens and cost always visible — top 5 priorities at a glance

### Event Row (Expanded Inline)

- **Top bar:** 4 stat boxes — Input Tokens, Output Tokens, Cost, Model
- **Raw Prompt:** monospace block, full text, scrollable, copy button
- **Raw Response:** monospace block, full text, scrollable, copy button
- **Secondary info (collapsed by default):** tool names, session link, trace ID, latency, cache tokens, raw JSON

### Sessions Page

- List of sessions sorted by most recent
- Each row: user avatar, session duration, total events, total tokens, total cost
- Click to expand: chronological timeline of all events in that session

### Users Page

- Table: user email, display name, total sessions, total tokens, total cost, last active
- Click user row to filter events/sessions by that user

### Dashboard

- 4 stat cards: Total Spend, Total Tokens, Active Sessions, Active Users
- Usage over time chart (tokens or cost, selectable)
- Provider breakdown
- Recent events table (last 10, compact)

## Section 5: One-Command Startup & Zero-Config

### Single Command: `npm run dev`

Uses `concurrently` to run both services:

```json
{
  "dev": "concurrently \"npm run dev:api\" \"npm run dev:web\"",
  "dev:api": "cd services/ingest && ../.venv/bin/uvicorn app.main:app --reload --port 8000",
  "dev:web": "npm run dev --workspace @telemetry-aio/web"
}
```

### Setup Script: `npm run setup`

- Copies `.env.example` files to their locations if they don't exist
- Creates Python `.venv` and installs dependencies via pip
- Runs `npm install` for all workspaces
- Prints "Ready! Run `npm run dev`"

### First-Time Experience

```bash
git clone <repo> && cd telemetry-aio
npm run setup
npm run dev
```

Backend auto-creates SQLite DB and seeds bootstrap data on startup. Frontend starts on :3000, backend on :8000. Sign in with Supabase magic link, land on dashboard.

## Out of Scope (Future Work)

- Budgets page (data model exists, UI deferred)
- Projects/Settings pages
- Hard budget enforcement (alerts only)
- Docker/docker-compose
- Production deployment configs (Vercel/Railway)
- Role-based access control within orgs
- Data export/CSV download
- Real-time WebSocket updates
