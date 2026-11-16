# Phase 07 — Aerospace MCP Service

Status: **implemented; local and integration verification complete, live deployment not performed**

This document defines the standalone FLLY Aerospace MCP service: its domain
contract, transport model, evidence policy, tool surface, and acceptance
evidence. The service lives in `services/aerospace-mcp` and is independent of
the Forge app, its resolvers, and Atlassian Forge MCP.

## Objective

Expose the FLLY aerospace knowledge base to MCP clients without weakening the
evidence standards of the application. A client must be able to discover
aircraft, components, engines, equations, and references; retrieve provenance;
validate units; and receive controlled errors — over either a local stdio
transport or an authenticated remote HTTP transport.

The service is an engineering aid. It does not certify airworthiness, replace
an approved process, or turn a citation into a finding.

## Why a separate service

- Forge resolvers answer the Custom UI. They are not an MCP transport.
- Atlassian Forge MCP exposes Atlassian product context. It is not an aerospace
  catalogue.
- A standalone process can be versioned, tested, and deployed independently,
  and can serve editors, agents, and scripts that never load the Forge app.
- The domain and repository layers are transport-independent, so the same
  service can later run against a database instead of fixtures.

## Architecture

```text
MCP client
   │  stdio or Streamable HTTP
   ▼
transport/configure-transport.ts
   │  one server instance per request in HTTP mode
   ▼
server/create-server.ts
   ├── register-tools.ts
   ├── register-resources.ts
   └── register-prompts.ts
   ▼
services/*  ── validation/* ── domain/units.ts, domain/provenance.ts
   ▼
repositories/knowledge.repository.ts
   ▼
repositories/fixture.repository.ts → data/fixtures
```

Dependency rules:

- The MCP layer depends on `KnowledgeRepository`, never on fixture modules.
- Tool handlers validate at the schema boundary, delegate to services, and wrap
  the result in a versioned envelope.
- Services own lookup, comparison, search, and controlled errors.
- Domain code owns types, provenance ranking, and units. It imports no MCP code.
- A repository failure becomes `DATA_SOURCE_UNAVAILABLE`, not a crash.

## Versioning

| Constant | Value | Scope |
|---|---|---|
| `KNOWLEDGE_SCHEMA_VERSION` | `2` | Envelope and record shape |
| `DATASET_VERSION` | `flly-aerospace-fixtures-2` | Fixture catalogue |
| `SERVER_VERSION` | `0.8.0` | Service release |

Every success and failure envelope carries the schema version, dataset version,
and server identity. Records additionally carry `recordVersion`. A client can
therefore detect a catalogue change without diffing payloads.

## Evidence contract

Each record has:

- `provenance`: a non-empty list of sources, each with a verification status and a separate `confidence` level;
- `verificationStatus`: the record's own claim;
- `sourceReferences`: stable reference ids;
- `corrections`: optional correction history.

Rules enforced by validation and tests:

1. At least one provenance entry is required.
2. A record cannot be stronger than the strongest source in its provenance.
3. `manufacturer-published` and `independently-verified` require a source with
   both an organisation and a URL.
4. Machine extraction is recorded, but produces a warning when presented as
   verification.
5. Corrections should record previous and new values.
6. Missing metrics are reported, never assumed zero.
7. Unknown units and dimension mismatches are errors.
8. Aircraft mass breakdowns must sum to MTOW, and component masses may not exceed empty mass.
9. Engine mass must agree with the linked engine component, and gear and fuel capacities are screened.
10. Every cited reference and provenance source id must resolve.

Verification statuses, strongest first:

`manufacturer-published`, `independently-verified`, `secondary-source`,
`experimental`, `estimated`, `unverified`.

## Data policy

- All 14 aircraft are fictional FLLY design studies and are returned with
  `fictional: true`.
- Aircraft carry an explicit `emptyMass`, `payload`, `fuel`, and
  `maxTakeoffMass` breakdown. Electric aircraft count the battery in empty mass
  and report zero fuel.
- Component and engine values are illustrative estimates with `estimated`
  provenance. No manufacturer specification is fabricated.
- Jet engines use TSFC in `kg/(kN*s)`; shaft engines use BSFC in `kg/(kW*h)`.
  The earlier TF50 TSFC and TP12 SFC errors are retained in the correction log.
- NACA section geometry is public domain. Attached coefficients, masses, loads,
  and performance values in this dataset are not extracted from NACA reports.
- Reference records expose metadata, licence, and permitted use only. No
  copyrighted document is downloaded, cached, or redistributed.
- Equations are textbook relationships with assumptions, applicability, and
  limitations. They are not certification methods.

## Dataset scale and audit

Schema 2 expands the fixture catalogue to 183 records:

| Record type | Count | Coverage |
|---|---:|---|
| Aircraft | 14 | Piston, turboprop, turbofan, electric, sailplane, cargo, BWB, supersonic |
| Components | 88 | All 14 categories, including electrical, thermal, ice protection, cabin, and structures |
| Engines | 11 | Turbofan, turbojet, turboprop, piston, electric |
| Equations | 40 | Aerodynamics, flight mechanics, propulsion, atmosphere, mass properties, structures |
| References | 30 | Public-domain, government, textbook, standards, regulatory, and tool metadata |

`get_dataset_manifest` and `aerospace://manifest` return a SHA-256 checksum,
counts, coverage, revision history, the correction log, an uncertainty policy,
and the result of 15 automated checks. The dataset test requires zero audit
errors and zero warnings.

## Tools

All ten tools are read-only, idempotent, and closed-world.

| Tool | Input | Output |
|---|---|---|
| `search_aerospace_knowledge` | `query`, optional `topic`, `category`, `sourceType`, `limit` | Bounded scored hits with verification and sources |
| `get_engineering_equation` | `equationId` | Full equation record |
| `search_engineering_equations` | optional `query`, `discipline`, `topic`, `limit` | Bounded equations and disciplines |
| `lookup_aircraft` | `aircraftId`, or `manufacturer`/`model`, optional `limit` | Matches, ambiguity flag |
| `lookup_aircraft_component` | `componentId` | Full component record |
| `lookup_engine` | `engineId`, or `manufacturer`/`model`, optional `limit` | Matches and linked components |
| `get_technical_reference` | `referenceId` | Metadata and permitted-use note |
| `compare_aircraft_components` | `componentIds`, optional `metrics` | Canonical units, explicit gaps, notes |
| `validate_component_data` | `componentId` or ad-hoc `component` | Checks, issues, disclaimer |
| `get_dataset_manifest` | none | Checksum, counts, coverage, corrections, uncertainty policy, audit |

Schemas are declared with Zod. The SDK rejects malformed arguments before a
handler runs. Service errors use stable codes: `INVALID_INPUT`, `NOT_FOUND`,
`AMBIGUOUS_QUERY`, `DATA_SOURCE_UNAVAILABLE`, `INTERNAL_ERROR`.

### Response bounds

- Search: 1–25 results, default 5.
- Aircraft and engine lookup: 1–10 matches.
- Comparison: 2–6 components, optional metric filter.
- Resource list payloads: 25 records.
- Tool text: 64,000 characters; full bounded data remains in
  `structuredContent`.
- HTTP request body: 1 MiB.

## Resources

Fixed resources: `aerospace://knowledge`, `aerospace://equations`,
`aerospace://aircraft`, `aerospace://components`, `aerospace://engines`,
`aerospace://references`.

Templates: `aerospace://equations/{topic}`,
`aerospace://aircraft/{aircraftId}`, `aerospace://components/{componentId}`.

List payloads carry `count`, `total`, and `bounded`. Unknown record ids raise an
MCP `InvalidParams` error rather than an empty success.

## Prompts

| Prompt | Purpose |
|---|---|
| `explain_aerodynamic_equation` | Variables, units, assumptions, worked example, misuse |
| `analyze_aircraft_configuration` | Configuration summary, recorded values, gaps, provenance |
| `explain_component_function` | Function, interfaces, constraints, unknowns |
| `investigate_flight_failure` | Falsifiable hypotheses and discriminating evidence |
| `compare_propulsion_systems` | Normalised comparison, mission sensitivity, provenance |

Prompts embed records, name the tools that produced them, and require the model
to separate observation, inference, and missing evidence.

## Transports and authentication

### stdio

The default. Only JSON-RPC goes to stdout; diagnostics go to stderr. Suitable
for editor integrations and the demo client.

### Streamable HTTP

- Stateless: a fresh server and transport per request.
- `POST /mcp` only; `GET` and `DELETE` return `405`.
- `Authorization: Bearer <token>` required. The token comes from
  `FLLY_MCP_AUTH_TOKEN` and must be at least 16 characters.
- Comparison uses SHA-256 digests and `timingSafeEqual`, so value and length do
  not leak through timing.
- `/healthz` is unauthenticated and exposes no secret.
- Additional statuses: `401` unauthorised, `404` unknown path, `413` oversized
  body, `415` wrong content type.
- TLS is expected to terminate at a reverse proxy. The default bind address is
  loopback.

## Verification

Commands, from `services/aerospace-mcp`:

```sh
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 test
corepack pnpm@10.18.0 build
corepack pnpm@10.18.0 test:built
corepack pnpm@10.18.0 demo
```

The suite covers unit conversion, search ranking and filters, component
validation, all tools and resources and prompts through the official client,
data-source failure mapping, a real stdio child process, and authenticated HTTP
discovery. The demo performs a real handshake and lookup over stdio and over
HTTP.

## Acceptance evidence

| Criterion | Evidence |
|---|---|
| Supported SDK initialises | `@modelcontextprotocol/sdk@1.27.1`; handshake in stdio and HTTP tests |
| Compatible client discovery | Official `Client` over in-memory, stdio, and HTTP; 10 tools, 7 fixed resources, 3 templates, 5 prompts |
| Input validation | Zod schemas on every tool; SDK rejection test |
| Expected fixture results | Exact-id, equation, comparison, resource, prompt assertions |
| Controlled missing records | `NOT_FOUND` tool error and `InvalidParams` resource error |
| Provenance preserved | Record, envelope, resource, and prompt assertions |
| Invalid units detected | Unit conversion and semantic validation tests |
| Bounded responses | Search/compare limits, 25-record lists, 64,000-character text, 1 MiB body |
| Database failure handled | Injected `DataSourceUnavailableError` → `DATA_SOURCE_UNAVAILABLE` |
| Remote authentication | `401`, wrong token, constant-time comparison, authenticated lookup |
| Real client discovery and lookup | stdio and HTTP integration suites, plus demo output |

## Limitations

- No live data source or database migration; fixtures are the only repository.
- One shared bearer token; no per-client identity or OAuth.
- No sessions, resumability, or server-initiated notifications over HTTP.
- No TLS termination in-process.
- No document download or full-text indexing of external sources.
- No vector search; the dataset does not justify the infrastructure.
- `forge lint` and live Forge deployment remain unavailable in this environment;
  this service does not depend on them.

## Next phase

Phase 08 can build on this contract without changing it: a live repository can
implement `KnowledgeRepository`, and a client can consume the same tools,
resources, and prompts.
