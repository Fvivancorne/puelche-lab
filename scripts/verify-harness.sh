#!/usr/bin/env bash
set -euo pipefail

MODE="${1:---fast}" # --fast (Capa 1+2 unit) | --full (Capa 1+2 mutation+3 E2E)
CHECKS_RUN=()

log_audit() {
  local status="$1"
  mkdir -p .lidr
  python3 - "$MODE" "$status" "${CHECKS_RUN[*]:-none}" <<'PY'
import json, sys
from datetime import datetime, timezone
entry = {
    "ts": datetime.now(timezone.utc).isoformat(),
    "mode": sys.argv[1],
    "status": sys.argv[2],
    "checks": sys.argv[3].split() if sys.argv[3] != "none" else [],
}
with open(".lidr/harness-audit.jsonl", "a", encoding="utf-8") as fh:
    fh.write(json.dumps(entry) + "\n")
PY
}

trap 'rc=$?; [ "$rc" -ne 0 ] && log_audit "fail"' EXIT

echo "=== [LIDR HARNESS] Mode: ${MODE} ==="

# Capa 1: Static Gates & Security ($0)
if [ -f "tsconfig.json" ] && [ -x "node_modules/.bin/tsc" ]; then
  echo "[Capa 1] tsc --noEmit"
  ./node_modules/.bin/tsc --noEmit
  CHECKS_RUN+=("tsc")
fi

if [ -f "package.json" ] && grep -q '"lint"' package.json && [ -d "node_modules" ]; then
  echo "[Capa 1] npm run lint"
  npm run lint --silent
  CHECKS_RUN+=("lint")
fi

if [ -x "node_modules/.bin/prettier" ] && [ -d "src" ]; then
  echo "[Capa 1] prettier --check src"
  ./node_modules/.bin/prettier --check src
  CHECKS_RUN+=("prettier")
fi

if command -v ruff >/dev/null 2>&1 && { [ -f "pyproject.toml" ] || [ -f "requirements.txt" ]; }; then
  echo "[Capa 1] ruff check & format"
  ruff check .
  ruff format --check .
  CHECKS_RUN+=("ruff")
fi

# Capa 2: Unit Tests ($0)
if [ -x "node_modules/.bin/vitest" ]; then
  echo "[Capa 2] vitest run"
  ./node_modules/.bin/vitest run --reporter=dot
  CHECKS_RUN+=("vitest")
fi

if command -v pytest >/dev/null 2>&1 && [ -d "tests" ]; then
  echo "[Capa 2] pytest -q"
  pytest -q
  CHECKS_RUN+=("pytest")
fi

if [ "$MODE" = "--full" ]; then
  # Capa 2b: Mutation Testing (adaptativo por stack)
  if [ -f "stryker.config.mjs" ] || [ -f "stryker.config.json" ]; then
    echo "[Capa 2b] Stryker mutation testing"
    if [ -x "node_modules/.bin/stryker" ]; then
      ./node_modules/.bin/stryker run
    elif command -v stryker >/dev/null 2>&1; then
      stryker run
    else
      npx --yes @stryker-mutator/core run
    fi
    CHECKS_RUN+=("stryker")
  elif [ -x "scripts/mutmut_gate.sh" ]; then
    echo "[Capa 2b] Mutmut mutation testing"
    ./scripts/mutmut_gate.sh
    CHECKS_RUN+=("mutmut")
  fi

  # Capa 3: E2E Probing (solo si existe playwright.config)
  if [ -f "playwright.config.ts" ] || [ -f "playwright.config.mjs" ]; then
    echo "[Capa 3] Playwright (chromium + webkit + mobile-webkit on :${PORT:-3001})"
    PORT="${PORT:-3001}" npx playwright test --project=chromium --project=webkit --project=mobile-webkit
    CHECKS_RUN+=("playwright")
  fi
fi

log_audit "pass"
echo "=== [LIDR HARNESS] PASS ==="
