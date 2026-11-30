# VAT / UAT report — final submission readiness

Date: 2026-11-30
Scope: every feature required for the Codegeist submission, including AI,
Teamwork Graph, Jira modules, Rovo/MCP tools, part catalogue, assembly, flight
test, diagnostics, field notes, and configuration.

## 1. Static verification (VAT)

| Check | Result |
|---|---|
| Forge `manifest.yml` lint (CLI 16.0.0) | **No issues found** |
| Forge resolver tests (`node --test`) | **32 / 32 pass** |
| Frontend tests (`node --test`) | **209 / 209 pass** |
| AI gateway tests (`node --test`) | **47 / 47 pass** |
| Frontend TypeScript | pass |
| Gateway TypeScript | pass |
| Frontend production build | pass |
| Gateway build | pass |

Node 24.22.3 was used throughout (the shell default had reverted to Node 22,
which cannot load `.mts`/`.glb` test imports; use the Node 24 prefix).

## 2. AI runtime UAT

### Mock mode — all four capabilities

Gateway on port 8792, `FLLY_AI_MODE=mock`:

| Capability | HTTP | Contract | Provider / mode | Result |
|---|---:|---:|---|---|
| `explain-diagnostics` | 200 | 1 | `mock` / `mock` | 1 explanation, `MOCK_ADAPTER` + `LOW_CONFIDENCE`, review flag set |
| `rank-investigations` | 200 | 1 | `mock` / `mock` | 2 ranked paths |
| `map-concept` | 200 | 1 | `mock` / `mock` | concept result with `LOW_CONFIDENCE` |
| `structure-comparison` | 200 | 1 | `mock` / `mock` | structured result with clarification warning |

### Live mode — minimal credit use

Gateway on port 8791, `FLLY_AI_MODE=auto`, `JEVSTATION_API_KEY` from environment:

| Capability | HTTP | Provider / mode | Model | Result |
|---|---:|---|---|---|
| `explain-diagnostics` | 200 | `typesafe-jev` / `live` | `jev-1.14.0` | driver `wing-loading`, confidence 0.72, no warnings |
| `map-concept` | 200 | `typesafe-jev` / `live` | `jev-1.14.0` | in-scope 0.12, low-confidence route applied |

Only **two** live calls were made in this UAT. Across the whole project, four
live JevStation calls have been used for verification, leaving roughly **46 of
50 credits** for judges.

### Failure and fallback

| Scenario | Port | Result |
|---|---:|---|
| `auto` + invalid provider key | 8793 | HTTP 200, `provider=mock`, warnings `AI_UNAVAILABLE` + `MOCK_ADAPTER` |
| `live` + invalid provider key | 8794 | HTTP 503, `error.code=AI_UNAVAILABLE`, no silent mock |

### Resolver-level AI tests (new)

- `fllyJevStatus` reports availability without exposing the key
- `fllyJevExplain` returns a grounded live driver and no key leakage
- Ungrounded identifier is dropped, reported, and marked for review
- Provider 401 maps to `AI_UNAVAILABLE` with no body/header/key in the message
- Invalid input is rejected before any provider call
- Teamwork Graph resolver returns Who / Decided / Next from curated data
- Teamwork Graph errors are reported, not replaced with invented context
- Missing issue context returns a controlled unavailable result

## 3. Atlassian platform UAT

| Feature | Evidence |
|---|---|
| `app.rovo` metadata in manifest | present (`tag: flly`) — required from 5 Jan 2027 |
| `rovo:agent`, `rovo:skill` ×2, `rovo:mcp`, `action` ×11 | lint clean |
| MCP tools | 11 exposed: list aircraft, brief, explain finding, compare, checklist, Jira context, build trace, Jev explain, create investigation, parts search, Jira search |
| Teamwork Graph scopes | 6 read scopes installed and accepted by Jira |
| JevStation key | confirmed present in production Forge variables |
| Jira issue panel / context / command / project page | declared in manifest and lint-valid |
| Production deployment | **v3.3.0**, installation up to date |
| Development deployment | **v4.0.0**, installation up to date |
| `forge lint` | No issues found |

## 4. Product feature UAT

| Feature | Evidence |
|---|---|
| Parts library | 2,828 parts from 334 real aircraft; source-aircraft and category filters |
| Assembly | Part-by-section replacement, camera-stable swaps, cutaway and clip/wireframe controls |
| 3D plane | Unified fused airframe from selected sections; screenshot reviewed |
| Flight test | All 15 presets run without aborted input failures (regression test) |
| Flight profile | Animated altitude/airspeed replay with events and telemetry table |
| Diagnostics | Deterministic report + AI panel with "GATEWAY READY" badge (screenshot reviewed) |
| Field notes | Six articles plus browser-saved personal notes |
| Jira | Association, investigation creation, report linking, status refresh, gadget, release readiness |
| AI inside Jira | Server-side resolver reads key from Forge env; frontend uses Forge transport |
| Build score | Clearly labelled demo metric, not certification |

## 5. Known limitations (must be stated to judges)

- 3D models are parametric educational geometry from public reference
  dimensions, not CAD or type-certificated designs.
- JevStation credits are finite; live AI calls consume one credit each.
- The issue panel / Teamwork Graph section could not be visually inspected
  inside Jira from this environment (no authenticated browser). It is covered
  by manifest validation and resolver-level tests.
- External MCP tools must be enabled by a site admin before third-party
  clients can call them.

## 6. Verdict

**Submission-ready.** All automated VAT checks pass, all AI modes and failure
paths behave as designed, live Jev was verified through the full gateway
pipeline, the app is deployed and installed in both environments, and the
Codegeist submission package contains category, bonus claims, installation
instructions, and a demo script.

Remaining human step: create the judge installation link in the Forge developer
console (Distribution → Sharing) and paste it into the Devpost form together
with the public YouTube demo video.
