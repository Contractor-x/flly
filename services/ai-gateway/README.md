# FLLY AI gateway

Evidence-grounded decision support for the FLLY aerospace workspace. The
gateway asks a decision model to make small, typed judgements about evidence
that the deterministic engineering and diagnostics layers already produced. It
never calculates, changes, or overrides an engineering value.

> Decision support only. An answer here is not an airworthiness determination,
> not a substitute for flight-test or maintenance data, and not a replacement
> for an approved engineering process.

- **Service:** `flly-ai-gateway`
- **Version:** `0.1.0`
- **Contract version:** `1`
- **AI model version:** `flly-ai-1`
- **Decision model:** TypeSafe Jev, alias `jev-latest` (documented as `jev-1.14.0` at the time of writing)
- **SDK:** `@typesafe-ai/sdk@0.7.0` (Node.js 22 or newer)
- **Vendor endpoint:** `POST https://api.typesafe.ai/v1/systemone`

---

## Why a separate service

The TypeSafe key must never reach a browser or a Forge resolver bundle. The
gateway is a standalone Node service, like `services/aerospace-mcp`, so that:

- the vendor SDK import is isolated in one adapter file;
- the key lives only in this process's environment;
- the whole capability surface can be tested offline with a deterministic mock;
- a vendor outage cannot break assembly, flight simulation, or diagnostics.

The frontend talks to this service through a transport abstraction. Engineering
views keep working when the gateway is unavailable, and the UI shows whether an
answer came from a live model or the mock.

---

## What was verified, and what was not

Before writing the adapter, the vendor documentation and published SDK were
checked directly:

- [`@typesafe-ai/sdk@0.7.0`](https://www.npmjs.com/package/@typesafe-ai/sdk) is the current release and declares Node.js `>=22`.
- The SDK sends `POST /v1/systemone` with `Authorization: Bearer <key>` and accepts `state`, `questions`, and `model`.
- Question types used here are `choice`, `score`, and `noul` (probability of yes / of a true statement).
- `choice` and `score` answers carry `confidence` in `0..1`; `noul` does not.
- `score` returns an expected score that may fall between integer rubric levels.
- Documented request limits: 32 MiB body, 64k context, 32k per question.
- Documented error statuses include `400`, `401`, `413`, `415`, `422`, `429`, and `529`; the SDK maps these to typed errors.

No endpoint, parameter, model name, or limit in this service is invented. The
only live call is `client.systemOne(...)` from the official SDK.

Not verified here: a real network call with a real key. The repository contains
no credential, so the live adapter is covered by tests with an injected fake
`fetch` that mimics the documented response and error shapes. Running against
the live provider requires the operator to supply `TYPESAFE_API_KEY`.

---

## Architecture

```
src/
  domain/
    contracts.ts        wire types, warnings, error codes, versions
    decision-model.ts   vendor-neutral DecisionModel<Input, Output>
    evidence.ts         validation, escaping, state building, allowlists
    errors.ts           controlled gateway error and Result type
  adapters/
    jev.adapter.ts      the only file that imports @typesafe-ai/sdk
    mock.adapter.ts     deterministic, labelled mock
  services/
    interpretation.service.ts   the four capabilities, grounding, routing
  server/
    http.ts             auth, body bound, envelope, status mapping
  config.ts             environment configuration
  index.ts              composition and process entry point
```

The boundary is `DecisionModel<Input, Output>`:

```ts
interface DecisionModel<Input, Output> {
  evaluate(input: Input): Promise<Output>;
}
```

The service depends on that interface, not on a vendor. Swapping the provider
means writing one adapter, not touching evidence rules, grounding, or the HTTP
surface.

---

## Capabilities

All four are decision support. None returns generated prose.

| Capability | Question it answers | Model answers used |
|---|---|---|
| `explain-diagnostics` | Which supplied concept most plausibly drives each supplied finding? | `choice` per finding, `noul` for consistency |
| `rank-investigations` | How strongly does the evidence support each supplied investigation path? | `score` per path |
| `map-concept` | Which supplied concept and records match a learner question? | `choice`, `noul` per record |
| `structure-comparison` | Is a comparison intent specific enough, and which supplied components and metrics does it name? | `noul`, `score`, `noul` per item |

Jev does not generate strings. Every user-facing sentence is composed by code
from counts, labels, and thresholds. The design rule is: **Jev selects, FLLY
writes.** A reviewer can trace each word to a deterministic branch.

Two sentinels let the model decline: one for “no supplied concept fits” and one
for “none of the supplied concepts addresses this question”. Sentinel names are
generated so they cannot collide with a supplied identifier.

---

## Grounding and review rules

These are enforced in code, not requested in a prompt:

1. **Allowlists.** The model may only name identifiers supplied in the request.
   Any other identifier is dropped, returned in `ungrounded`, and reported with
   `UNGROUNDED_OUTPUT_DROPPED`.
2. **Type checking.** An answer whose type does not match its question is
   dropped, and the affected item is marked for review.
3. **Confidence routing.** A choice or score answer below `0.6` confidence sets
   `reviewRequired` and emits `LOW_CONFIDENCE`. A `noul` below `0.6` counts as
   not relevant.
4. **Consistency checks.** A finding that the model judges less than 60%
   consistent with the rest of the supplied evidence is flagged rather than
   explained away.
5. **Untrusted evidence.** Supplied text is NFC-normalised, stripped of control
   characters, and escaped (`&`, `<`, `>`), so a diagnostic string cannot close
   an `<evidence>` block or forge a new one. Escaping, truncation, or a dropped
   answer is always reported in `meta.warnings`.
6. **Bounded input.** At most 48 evidence items, 1 200 characters per item, and
   24 000 characters of state. Longer input is truncated and flagged, never
   silently sent.

The deterministic engineering engine, diagnostics registry, and simulation
remain authoritative. `meta.authoritativeSource` is the literal
`'deterministic-engine'`.

---

## Modes

`FLLY_AI_MODE` selects one of three behaviours:

| Mode | Live provider ready | Live call fails | Result |
|---|---|---|---|
| `mock` | ignored | not attempted | labelled mock, `MOCK_ADAPTER` |
| `auto` | yes | falls back | labelled mock, `AI_UNAVAILABLE` + `MOCK_ADAPTER` |
| `auto` | no key | not attempted | labelled mock, `NO_API_KEY` + `MOCK_ADAPTER` |
| `live` | yes | controlled error | no fallback |
| `live` | no key | not attempted | `AI_UNAVAILABLE`, no fallback |

`live` never pretends: if a live answer is required, a mock answer is not
returned. `auto` never hides the fallback: the response says `mode: "mock"` and
carries both warnings.

---

## HTTP API

Routes:

```
GET  /health
GET  /v1/ai/capabilities
POST /v1/ai/explain-diagnostics
POST /v1/ai/rank-investigations
POST /v1/ai/map-concept
POST /v1/ai/structure-comparison
```

Success envelope:

```json
{
  "contractVersion": 1,
  "gateway": { "name": "flly-ai-gateway", "version": "0.1.0" },
  "data": { }
}
```

Error envelope:

```json
{
  "contractVersion": 1,
  "gateway": { "name": "flly-ai-gateway", "version": "0.1.0" },
  "error": { "code": "INVALID_INPUT", "message": "concepts: ..." }
}
```

Status mapping:

| Code | Status |
|---|---|
| `INVALID_INPUT` | 400 |
| `UNAUTHORIZED` | 401 |
| `NOT_FOUND` | 404 |
| `METHOD_NOT_ALLOWED` | 405 |
| `PAYLOAD_TOO_LARGE` | 413 |
| `AI_MALFORMED_OUTPUT` | 502 |
| `AI_UNAVAILABLE` | 503 |
| `AI_TIMEOUT` | 504 |
| `INTERNAL` | 500 |

Authentication is a bearer token in `Authorization`. When
`FLLY_AI_GATEWAY_TOKEN` is set, `/v1/ai/*` requires it; `/health` stays open for
readiness checks. When the host is loopback and no token is set, the gateway
runs in local development mode. A non-loopback bind without a token is a
configuration error, not a warning.

Every response sets `Cache-Control: no-store`. `FLLY_AI_ALLOWED_ORIGIN` adds CORS
headers for exactly one origin; without it, no CORS headers are sent.

---

## Configuration

See [`.env.example`](.env.example). Summary:

| Variable | Default | Notes |
|---|---|---|
| `FLLY_AI_MODE` | `auto` | `auto`, `live`, or `mock` |
| `FLLY_AI_HOST` | `127.0.0.1` | non-loopback requires a token |
| `FLLY_AI_PORT` | `8791` | |
| `FLLY_AI_GATEWAY_TOKEN` | unset | bearer token for `/v1/ai/*` |
| `FLLY_AI_ALLOWED_ORIGIN` | unset | one http(s) origin |
| `FLLY_AI_TIMEOUT_MS` | `9000` | 250–60 000 |
| `FLLY_AI_MAX_BODY_BYTES` | `262144` | 4 096–4 194 304 |
| `TYPESAFE_API_KEY` | unset | live adapter only |
| `TYPESAFE_BASE_URL` | vendor default | optional |
| `TYPESAFE_MODEL` | `jev-latest` | optional alias or pinned model |

The gateway never echoes `TYPESAFE_API_KEY`, a provider header, or a provider
response body. Provider failures are reduced to a status code or an error
class before they become a message.

---

## Run it

```bash
cd services/ai-gateway
corepack pnpm@10.18.0 install
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 test        # 47 tests, no network
corepack pnpm@10.18.0 demo        # offline, labelled mock output
corepack pnpm@10.18.0 build
corepack pnpm@10.18.0 test:built
corepack pnpm@10.18.0 start
```

The start banner prints the bind address, the configured mode, and whether a
live provider is ready — never the key. To try the live provider:

```bash
TYPESAFE_API_KEY=... FLLY_AI_MODE=live FLLY_AI_GATEWAY_TOKEN=... \
  corepack pnpm@10.18.0 start
```

---

## Tests

`node --test` covers, without a network:

- contract validation, identifier rules, duplicate detection, and size caps;
- escaping and tag-escape injection through evidence and learner questions;
- truncation and `INPUT_TRUNCATED` / `UNTRUSTED_EVIDENCE_SANITISED` warnings;
- a model that names an unsupplied concept: dropped, reported, marked for review;
- malformed model output, including a wrong answer type;
- timeout of a hanging model;
- `auto` fallback versus `live` hard failure, and `NO_API_KEY` in `auto`;
- fake-`fetch` mapping of successful, `401`, `429`, and transport failures, with
  assertions that the provider body never reaches the error message;
- HTTP authentication, body limit, wrong method, unknown route, CORS, error
  status mapping, and health readiness;
- that the caller's request object is not mutated;
- that no key material appears in status, summary, or readiness output.

The mock adapter is deterministic: the same request always produces the same
answers. It is not a trained model and is never described as one.

---

## Limits and honest caveats

- No credential is included. The live path is wired, typed, and tested against
  a fake transport, but not against the production provider in this repository.
- The mock is a test double for plumbing, not a source of aerospace judgement.
  Its answers should look arbitrary because they are.
- Jev selects among supplied options. It does not write explanations, cite
  documents, or discover concepts outside the allowlist.
- The gateway transmits only the bounded evidence the caller supplies. It does
  not have access to the component catalogue, saved reports, or user data.
- Nothing here is certified, approved, or suitable for operational decisions.
