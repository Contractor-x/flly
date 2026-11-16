# FLLY Aerospace MCP

An evidence-backed aerospace engineering knowledge service exposed over the
[Model Context Protocol](https://modelcontextprotocol.io). It gives MCP clients
structured access to aircraft design studies, components, engines, engineering
equations, and technical reference metadata — with provenance and verification
status attached to every record.

> This service is an engineering aid, not an airworthiness determination. It
> does not certify a design, validate a calculation for operational use, or
> replace an approved engineering process.

- **Server name:** `flly-aerospace-mcp`
- **Version:** `0.8.0`
- **Schema version:** `2`
- **Dataset:** `flly-aerospace-fixtures-2` (14 aircraft, 88 components, 11 engines, 40 equations, 30 references; 183 records)
- **MCP SDK:** `@modelcontextprotocol/sdk@1.27.1`
- **Transports:** stdio, stateless Streamable HTTP with bearer authentication

---

## What makes it different

Most MCP examples wrap a single API call. This service is built around an
evidence contract:

1. **Every record is versioned.** Records carry `recordVersion`, a dataset
   version, and a schema version. Responses carry the same versions, so a client
   can tell when the catalogue moved.
2. **Provenance is mandatory.** Each record names its sources, extraction
   method, and verification status. A record can never claim to be stronger than
   its sources; the validator fails it when it tries.
3. **Estimates stay estimates.** The fictional FLLY design studies are labelled
   `fictional: true` and `estimated` in the API, not buried in a footer.
4. **Missing data stays missing.** Component comparison reports absent metrics
   explicitly. Nothing is silently treated as zero.
5. **Units are checked.** Unknown units and dimension mismatches produce
   controlled errors before a comparison or validation succeeds.
6. **Responses are bounded.** Lists cap at 25 records, comparisons at 6
   components, and tool text at 64,000 characters.
7. **Failures are part of the protocol.** Errors use stable codes and never leak
   stack traces or filesystem paths.
8. **The dataset audits itself.** A checksum, counts, coverage matrix, revision
   history, correction log, uncertainty policy, and 15 automated consistency
   checks are exposed by `get_dataset_manifest` and `aerospace://manifest`.
9. **The transport is boring on purpose.** No sessions, no hidden state, no
   unauthenticated data route. One request, one server instance, one response.

---

## Quick start

Requirements: Node.js 20 or newer (tested on Node 24), Corepack, and pnpm 10.

```bash
cd services/aerospace-mcp
corepack pnpm@10.18.0 install

# Type-check, test, and build
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 test
corepack pnpm@10.18.0 build

# Run the demo against a real stdio server process
corepack pnpm@10.18.0 demo
```

The demo uses the official MCP client SDK to handshake, discover tools,
resources, and prompts, run a search, retrieve an equation, compare components,
read a resource, render a prompt, and provoke a controlled `NOT_FOUND` error.

### Run over stdio

```bash
node dist/src/index.js
```

The server writes only protocol messages to stdout. Diagnostics go to stderr.

### Run over HTTP

```bash
export FLLY_MCP_AUTH_TOKEN="$(openssl rand -hex 32)"
node dist/src/index.js --transport http --host 127.0.0.1 --port 8787
```

| Route | Method | Authentication | Purpose |
| --- | --- | --- | --- |
| `/healthz` | `GET`, `HEAD` | none | Liveness, version, dataset version, uptime |
| `/mcp` | `POST` | `Authorization: Bearer <token>` | JSON-RPC MCP endpoint |
| `/mcp` | `OPTIONS` | none | CORS preflight when `--allowed-origin` is set |
| other | any | n/a | `404` |

HTTP mode **refuses to start** without `FLLY_MCP_AUTH_TOKEN` of at least 16
characters. There is no insecure fallback. Tokens are compared in constant time
over SHA-256 digests, so neither value nor length leaks through timing.

```bash
curl -s http://127.0.0.1:8787/healthz | jq
```

```bash
curl -s http://127.0.0.1:8787/mcp \
  -H "Authorization: Bearer $FLLY_MCP_AUTH_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2025-06-18",
      "capabilities": {},
      "clientInfo": { "name": "curl", "version": "1.0.0" }
    }
  }' | jq
```

Then call a tool:

```bash
curl -s http://127.0.0.1:8787/mcp \
  -H "Authorization: Bearer $FLLY_MCP_AUTH_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "MCP-Protocol-Version: 2025-06-18" \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/call",
    "params": {
      "name": "get_engineering_equation",
      "arguments": { "equationId": "eq-dynamic-pressure" }
    }
  }' | jq
```

### Client configuration

Stdio, after building:

```json
{
  "mcpServers": {
    "flly-aerospace": {
      "command": "node",
      "args": ["/absolute/path/to/services/aerospace-mcp/dist/src/index.js"]
    }
  }
}
```

From source with `tsx`:

```json
{
  "mcpServers": {
    "flly-aerospace": {
      "command": "node",
      "args": [
        "--import",
        "tsx",
        "/absolute/path/to/services/aerospace-mcp/src/index.ts"
      ]
    }
  }
}
```

Remote HTTP clients need the bearer token in their transport headers. The demo
shows the official-SDK form:

```bash
FLLY_MCP_AUTH_TOKEN=... corepack pnpm@10.18.0 demo --http http://127.0.0.1:8787/mcp
```

---

## Tools

All tools are annotated `readOnlyHint: true`, `destructiveHint: false`,
`idempotentHint: true`, and `openWorldHint: false`.

| Tool | Purpose | Bounds |
| --- | --- | --- |
| `search_aerospace_knowledge` | Exact-id, normalised-term, and full-text search across all record types | 1–25 results |
| `get_engineering_equation` | Full equation record: variables, units, assumptions, applicability, limitations | one record |
| `search_engineering_equations` | Search equations by text, discipline, or topic | 1–25 results |
| `lookup_aircraft` | Aircraft by id, or by manufacturer and model | 1–10 matches |
| `lookup_aircraft_component` | Component specification with mass, dimensions, interfaces, provenance | one record |
| `lookup_engine` | Engine by id, or by manufacturer and model, with its linked component | 1–10 matches |
| `get_technical_reference` | Reference metadata and permitted-use guidance | one record |
| `compare_aircraft_components` | Normalise 2–6 components to canonical units and report gaps | 2–6 components |
| `validate_component_data` | Validate a stored id or ad-hoc record: schema, units, physical domains, provenance, verification consistency | one record |
| `get_dataset_manifest` | Dataset checksum, counts, coverage, corrections, uncertainty policy, and full self-audit | one manifest |

### Response envelope

Success:

```json
{
  "ok": true,
  "schemaVersion": 2,
  "datasetVersion": "flly-aerospace-fixtures-2",
  "server": { "name": "flly-aerospace-mcp", "version": "0.8.0" },
  "disclaimer": "Verification status describes the source record only. ...",
  "data": {}
}
```

Failure (`isError: true`):

```json
{
  "ok": false,
  "schemaVersion": 2,
  "datasetVersion": "flly-aerospace-fixtures-2",
  "server": { "name": "flly-aerospace-mcp", "version": "0.8.0" },
  "error": {
    "code": "NOT_FOUND",
    "message": "No component record matches id \"missing-component\".",
    "details": { "componentId": "missing-component" }
  }
}
```

Stable error codes: `INVALID_INPUT`, `NOT_FOUND`, `AMBIGUOUS_QUERY`,
`DATA_SOURCE_UNAVAILABLE`, `INTERNAL_ERROR`. Schema failures raised by the SDK
before a handler runs are returned as SDK validation errors.

---

## Resources

Resources are bounded and versioned. List payloads never return the whole
catalogue; each carries `count`, `total`, and `bounded`.

| URI | Kind | Content |
| --- | --- | --- |
| `aerospace://knowledge` | fixed | Dataset stats, topics, evidence policy |
| `aerospace://manifest` | fixed | Checksum, coverage, revision history, corrections, uncertainty policy, audit |
| `aerospace://equations` | fixed | Equation counts by topic and available disciplines |
| `aerospace://equations/{topic}` | template | Bounded equation index for one topic |
| `aerospace://aircraft` | fixed | Bounded aircraft summaries |
| `aerospace://aircraft/{aircraftId}` | template | Full aircraft record |
| `aerospace://components` | fixed | Bounded component summaries |
| `aerospace://components/{componentId}` | template | Full component record |
| `aerospace://engines` | fixed | Bounded engine summaries |
| `aerospace://references` | fixed | Reference metadata and permitted use |

Unknown record ids raise an MCP `InvalidParams` error.

---

## Prompts

Prompts are reusable evidence-first workflows. Each one embeds the relevant
records, names the tools that produced them, and requires the model to separate
observation, inference, and missing evidence.

| Prompt | Argument | Workflow |
| --- | --- | --- |
| `explain_aerodynamic_equation` | `equationId`, optional `question` | Meaning, units, assumptions, worked example, common misuse |
| `analyze_aircraft_configuration` | `aircraftId`, optional `focus` | Configuration summary, recorded values, design tensions, gaps, provenance |
| `explain_component_function` | `componentId`, optional `audience` | Function, interfaces, constraints, unknowns, provenance |
| `investigate_flight_failure` | `symptom`, optional `phase`, optional `aircraftId` | Hypotheses, discriminating evidence, gaps, explicit non-finding |
| `compare_propulsion_systems` | `engineIds`, optional `mission` | Normalised comparison, trade-offs, mission sensitivity, provenance |

---

## Architecture

```text
src/
├── domain/            Types, provenance rules, unit conversion
├── data/fixtures/     Versioned illustrative dataset
├── repositories/      KnowledgeRepository contract + fixture implementation
├── services/          Search, aircraft, component, engine, equation, reference
├── validation/        Zod schemas and semantic component validation
├── server/            Tool, resource, and prompt registration; envelopes
├── transport/         stdio and authenticated Streamable HTTP
└── index.ts           CLI, environment handling, graceful shutdown
```

The MCP layer depends on `KnowledgeRepository`, not on fixtures. A database
implementation can replace `FixtureRepository` without changing any tool,
resource, prompt, or schema. A repository that cannot answer raises
`DataSourceUnavailableError`, which surfaces as `DATA_SOURCE_UNAVAILABLE`.

Search is deliberately deterministic: exact identifier match, then normalised
title and term matches, then full-text scoring. There is no vector index,
because the current dataset does not justify one and exact provenance matters
more than semantic recall.

### Verification model

| Status | Meaning |
| --- | --- |
| `manufacturer-published` | Published by the manufacturer; still not an airworthiness finding |
| `independently-verified` | Checked by an independent party; this service does not re-certify it |
| `secondary-source` | Taken from an educational or secondary reference |
| `estimated` | An FLLY illustrative estimate |
| `experimental` | Valid only within the recorded test |
| `unverified` | No verification claimed |

A record's status cannot be stronger than the strongest status in its
provenance. `manufacturer-published` and `independently-verified` require a
source with both an organisation and a URL. Machine extraction is recorded but
does not itself confer verification.

`confidence` is a separate field: `high`, `medium`, or `low` describes how
confidently a value was extracted or estimated. A high-confidence transcription
of a weak secondary source is still not manufacturer data.

### Data honesty

- All 14 aircraft records are **fictional design studies**, including `flly-alpha-1` and `flly-beta-2`.
- Aircraft carry an explicit empty/payload/fuel/MTOW breakdown; electric aircraft count the battery in empty mass and set fuel to zero.
- The Beta correction log records the old 4330 kg gross-mass error and the replacement breakdown.
- Component and engine values are **illustrative estimates**, not manufacturer
  specifications.
- NACA section geometry is public domain; attached coefficients, masses, loads,
  and performance values remain educational estimates.
- Jet engines use TSFC in `kg/(kN*s)`; shaft engines use BSFC in `kg/(kW*h)`.
  The old TF50 TSFC of `0.061` and the TP12 thrust-based SFC were corrected and
  the corrections are retained in the records.
- Reference records contain **metadata and permitted-use notes only**. No
  copyrighted document is redistributed by this service.
- Equations are textbook relationships with stated assumptions and limitations;
  they are not certification methods.

---

## Tests

```bash
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 test
corepack pnpm@10.18.0 build
```

| Suite | What it proves |
| --- | --- |
| `tests/units.test.ts` | Conversion factors, canonical units, unknown units, dimension mismatches, non-finite values |
| `tests/search.test.ts` | Exact-id ranking, filters, normalisation, bounds, controlled input errors, comparison gaps |
| `tests/validation.test.ts` | Schema, unit, physical-domain, provenance, and verification-consistency checks |
| `tests/dataset.test.ts` | Zero audit errors, stable checksum, exact counts, referential integrity, mass closure, realistic SFC/BSFC bands, correction history, coverage |
| `tests/tools-resources.test.ts` | Official client over in-memory transport: all 10 tools, manifest, resources, templates, prompts, structured errors, injected data-source failure |
| `tests/stdio.test.ts` | A real child process through `StdioClientTransport`: capabilities, lookup, resource |
| `tests/http.test.ts` | Health endpoint, 401/405/413/415/404 paths, constant-time token comparison, authenticated discovery and lookup over Streamable HTTP |

Run the built artefacts with `corepack pnpm@10.18.0 test:built` after a build.

---

## Phase 07 acceptance evidence

| Requirement | Evidence |
| --- | --- |
| Server initialises with a supported SDK | `@modelcontextprotocol/sdk@1.27.1`; handshake asserted in stdio and HTTP tests |
| Compatible client discovers tools/resources/prompts | Official `Client` in in-memory, stdio, HTTP, and demo paths |
| Every tool validates input | Zod input schemas on all 10 tools; invalid-argument test |
| Fixtures return expected results | Exact-id, equation, comparison, resource, and prompt assertions; dataset audit has zero errors and warnings |
| Missing records return controlled errors | `NOT_FOUND` and MCP `InvalidParams` tests |
| Provenance is preserved | Envelope, record, resource, and prompt assertions |
| Invalid units are detected | Unit and semantic validation tests |
| Large responses are bounded | Search/compare limits, 25-record resource cap, 64,000-character text cap, 1 MiB body cap |
| Database failures are handled | Injected `DataSourceUnavailableError` → `DATA_SOURCE_UNAVAILABLE` |
| Remote authentication is tested | 401, wrong token, constant-time comparison, authenticated lookup |
| A compatible client completes discovery and lookup | stdio and HTTP integration suites plus `scripts/demo-client.ts` |

---

## Operational notes and limits

- **TLS is not terminated here.** Put the HTTP transport behind a reverse proxy
  that terminates TLS, and keep the bind address on loopback unless you intend
  to expose it.
- **One bearer token.** This is service-to-service authentication, not a user
  identity system. Per-client tokens or OAuth would be a separate phase.
- **Stateless HTTP.** Sessions, resumability, and server-initiated notifications
  are intentionally unsupported. Each request creates a fresh server instance.
- **No live data.** The dataset is immutable fixtures. A live repository would
  implement `KnowledgeRepository` and return `DataSourceUnavailableError` on
  outages.
- **No file downloads.** Reference records are metadata only. This service does
  not fetch, cache, or redistribute source documents.
- **Forge validation is offline.** `forge lint` and live Forge deployment could
  not be exercised in this environment; this service is independent of the
  Forge app and its resolvers.

---

## Licence and attribution

The service code is part of the FLLY repository. Fixture data is illustrative.
External references remain the property of their publishers; see each record's
`licence` and `permittedUse` fields before reusing any source material.
