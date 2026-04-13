#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> telemetry-aio setup"
echo ""

# Check Node.js
if ! command -v node &>/dev/null; then
  echo "ERROR: Node.js is required (>= 20). Install it and re-run."
  exit 1
fi
NODE_VERSION=$(node -v | sed 's/v//' | cut -d. -f1)
if [ "$NODE_VERSION" -lt 20 ]; then
  echo "ERROR: Node.js >= 20 required (found $(node -v))."
  exit 1
fi
echo "  Node.js $(node -v) OK"

# Check Python
PYTHON_CMD=""
for cmd in python3 python; do
  if command -v "$cmd" &>/dev/null; then
    PY_VERSION=$("$cmd" -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')")
    PY_MAJOR=$("$cmd" -c "import sys; print(sys.version_info.major)")
    PY_MINOR=$("$cmd" -c "import sys; print(sys.version_info.minor)")
    if [ "$PY_MAJOR" -ge 3 ] && [ "$PY_MINOR" -ge 11 ]; then
      PYTHON_CMD="$cmd"
      break
    fi
  fi
done
if [ -z "$PYTHON_CMD" ]; then
  echo "ERROR: Python >= 3.11 is required. Install it and re-run."
  exit 1
fi
echo "  Python $PY_VERSION OK ($PYTHON_CMD)"

# Create Python venv if missing
if [ ! -d "$ROOT_DIR/.venv" ]; then
  echo ""
  echo "==> Creating Python virtual environment at .venv/"
  "$PYTHON_CMD" -m venv "$ROOT_DIR/.venv"
fi

# Install Python dependencies
echo ""
echo "==> Installing Python dependencies"
"$ROOT_DIR/.venv/bin/pip" install --quiet --upgrade pip
"$ROOT_DIR/.venv/bin/pip" install --quiet -r "$ROOT_DIR/services/ingest/requirements.txt" 2>/dev/null \
  || "$ROOT_DIR/.venv/bin/pip" install --quiet -e "$ROOT_DIR/services/ingest" 2>/dev/null \
  || (cd "$ROOT_DIR/services/ingest" && "$ROOT_DIR/.venv/bin/pip" install --quiet .)
echo "  Python deps installed"

# Install Node.js dependencies
echo ""
echo "==> Installing Node.js dependencies"
npm install
echo "  Node deps installed"

# Copy env files if missing
echo ""
echo "==> Checking environment files"

if [ ! -f "$ROOT_DIR/services/ingest/.env" ]; then
  cat > "$ROOT_DIR/services/ingest/.env" << 'ENVEOF'
DATABASE_URL=sqlite:///./telemetry.db
TELEMETRY_CORS_ORIGINS=http://localhost:3000
TELEMETRY_API_KEY_SALT=dev-local-change-me
TELEMETRY_ALLOW_ANONYMOUS_INGEST=true
TELEMETRY_BOOTSTRAP_API_KEY=demo-key
TELEMETRY_BOOTSTRAP_ORGANIZATION_SLUG=demo-org
TELEMETRY_BOOTSTRAP_ORGANIZATION_NAME=Demo Org
TELEMETRY_BOOTSTRAP_PROJECT_SLUG=demo-project
TELEMETRY_BOOTSTRAP_PROJECT_NAME=Demo Project
TELEMETRY_BOOTSTRAP_USER_EMAIL=dev@example.com
TELEMETRY_BOOTSTRAP_USER_DISPLAY_NAME=Developer
TELEMETRY_BOOTSTRAP_BUDGET_USD=1000
ENVEOF
  echo "  Created services/ingest/.env (defaults)"
else
  echo "  services/ingest/.env already exists"
fi

if [ ! -f "$ROOT_DIR/apps/web/.env.local" ]; then
  cat > "$ROOT_DIR/apps/web/.env.local" << 'ENVEOF'
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_INGEST_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
ENVEOF
  echo "  Created apps/web/.env.local (defaults)"
else
  echo "  apps/web/.env.local already exists"
fi

echo ""
echo "========================================="
echo "  Setup complete!"
echo ""
echo "  Run: npm run dev"
echo ""
echo "  Web:  http://localhost:3000"
echo "  API:  http://localhost:8000"
echo "========================================="
