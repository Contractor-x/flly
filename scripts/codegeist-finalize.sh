#!/usr/bin/env bash
# Finalize the Codegeist submission from a machine where you can sign in.
# Run from the repository root: bash scripts/codegeist-finalize.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Current Forge CLI requires Node >=24.22.1.
NODE_BIN="/home/contractor/.nvm/versions/node/v24.22.3/bin"
if [ -d "$NODE_BIN" ]; then
  export PATH="$NODE_BIN:$PATH"
fi
echo "Node: $(node --version)"

# Install the current CLI into this Node prefix so `forge` is on PATH.
if ! command -v forge >/dev/null 2>&1 || ! forge --version >/dev/null 2>&1; then
  echo "Installing current Forge CLI..."
  npm install -g @forge/cli@latest
  hash -r
fi
echo "Forge CLI: $(forge --version)"

# app.rovo is mandatory for rovo:skill / rovo:mcp from 5 Jan 2027.
# Match the exact key so rovo:skill / rovo:mcp do not trigger a false positive.
if ! grep -q '^  rovo:$' manifest.yml; then
  python3 - <<'PY'
p = 'manifest.yml'
s = open(p).read()
needle = "app:\n  runtime:\n    name: nodejs24.x\n    memoryMB: 256\n    architecture: arm64\n"
addition = needle + "  rovo:\n    tag: flly\n    description: Aerospace build traceability and diagnostics tools\n    keywords:\n      - aircraft\n      - flight-test\n      - diagnostics\n"
assert needle in s, 'Could not locate app.runtime block'
open(p, 'w').write(s.replace(needle, addition, 1))
PY
  echo "Added app.rovo metadata to manifest.yml"
else
  echo "app.rovo already present"
fi

if ! forge whoami >/dev/null 2>&1; then
  if [ -n "${FORGE_EMAIL:-}" ] && [ -n "${FORGE_API_TOKEN:-}" ]; then
    echo "Signing in non-interactively with FORGE_EMAIL / FORGE_API_TOKEN..."
    printf '%s' "$FORGE_API_TOKEN" | forge login --email "$FORGE_EMAIL" --read-token --non-interactive
  else
    echo "Sign in when prompted:"
    forge login
  fi
fi
echo "Authenticated as: $(forge whoami | tail -2 | head -1)"

# `forge lint` exits non-zero when only an approval/warning is reported.
# Capture the output, fail on real errors, continue otherwise.
LINT_OUTPUT="$(forge lint 2>&1)" || true
printf '%s\n' "$LINT_OUTPUT"
if printf '%s\n' "$LINT_OUTPUT" | grep -Eq '[0-9]+ error'; then
  echo "Lint reported errors. Fix them before deploying." >&2
  exit 1
fi

forge deploy --environment production --non-interactive --approve MAJOR_VERSION_RULE
forge deploy --environment development --non-interactive --approve MAJOR_VERSION_RULE
forge install --upgrade --environment production --site one-atlas-pupy.atlassian.net --product Jira --non-interactive --confirm-scopes
forge install --upgrade --environment development --site one-atlas-pupy.atlassian.net --product Jira --non-interactive --confirm-scopes

echo
echo "Done. Create the judge installation link:"
echo "  1. https://developer.atlassian.com/console/myapps/ -> FLLY"
echo "  2. Distribution -> Edit -> Sharing: anyone with the link"
echo "  3. Select Jira, copy the generated link into the Devpost form"
echo
echo "MCP endpoint: https://mcp.atlassian.com/forge/434645b6-7c26-4dab-bd0a-8218f2d4b4fe"
