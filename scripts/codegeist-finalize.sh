#!/usr/bin/env bash
# Finalize Codegeist submission from a machine where you can sign in to Atlassian.
# Run from the repository root: bash scripts/codegeist-finalize.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

NODE_BIN="/home/contractor/.nvm/versions/node/v24.22.3/bin"
if [ -d "$NODE_BIN" ]; then
  export PATH="$NODE_BIN:$PATH"
fi

echo "Node: $(node --version)"
echo "Forge CLI: $(forge --version)"

# Current CLI (16.x) requires app.rovo for rovo:skill / rovo:mcp during judging.
if ! grep -q '^  rovo:' manifest.yml; then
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

# Authenticate (browser/API-token flow). This step needs you.
if ! forge whoami >/dev/null 2>&1; then
  echo "Sign in when prompted:"
  forge login
fi

echo "Authenticated as: $(forge whoami)"

forge lint
forge deploy --environment production --non-interactive --approve MAJOR_VERSION_RULE
forge deploy --environment development --non-interactive --approve MAJOR_VERSION_RULE
forge install --upgrade --environment production --site one-atlas-pupy.atlassian.net --product Jira --non-interactive --confirm-scopes
forge install --upgrade --environment development --site one-atlas-pupy.atlassian.net --product Jira --non-interactive --confirm-scopes

echo
echo "Done. Next, create the judge installation link:"
echo "  1. Open https://developer.atlassian.com/console/myapps/"
echo "  2. Select FLLY -> Distribution -> Edit"
echo "  3. Set Sharing to 'anyone with the link' and select Jira"
echo "  4. Copy the generated installation link into the Devpost form"
echo
echo "MCP endpoint: https://mcp.atlassian.com/forge/434645b6-7c26-4dab-bd0a-8218f2d4b4fe"
