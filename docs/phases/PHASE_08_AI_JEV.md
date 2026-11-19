# Phase 08 — AI and JEV

Status: **implemented; offline verification complete, live provider call not performed**

This document defines the FLLY AI gateway: its verified vendor contract, the
vendor-neutral decision boundary, the evidence policy, the three operating
modes, the HTTP surface, and the frontend integration. The service lives in
`services/ai-gateway` and is independent of the Forge resolver, the frontend
bundle, and the aerospace MCP server.

## Objective

Use Jev for what it is good at — fast, typed judgements over supplied evidence —
without letting it invent engineering facts, generate prose, or become a single
point of failure. The deterministic engineering, diagnostics, and simulation
layers stay authoritative. AI output is decision support that is visibly
labelled, grounded, bounded, and reviewable.

## What was verified before implementation

The official documentation and published SDK were read directly; no endpoint
or capability was guessed.

- `@typesafe-ai/sdk@0.7.0` is the current release, requires Node.js 22 or newer,
  and exposes ESM, CommonJS, and TypeScript declarations.
- The documented call is `POST https://api.typesafe.ai/v1/systemone` with
  `Authorization: Bearer <API_KEY>`, a `state`, named `questions`, and a `model`.
- Question primitives used here are `choice`, `score`, and `noul`.
- `choice` and `score` answers carry `confidence` in `0..1`; `noul` answers do
  not. `score` returns an expected score that may fall between rubric levels.
- The documented model alias `jev-latest` resolves to `jev-1.14.0` at the time
  of writing.
- Request limits: 32 MiB body, 64k context, 32k per question; finite numbers,
  UTF-8 without BOM, at most 64 nesting levels.
- Documented error statuses include `400`, `401`, `413`, `415`, `422`, `429`,
  and `529`. The SDK maps these to typed errors and retries `429`/`529` by
  default.
- Official references: `https://docs.typesafe.ai/llms.txt`,
  `introduction/quickstart`, `sdk/javascript`, `api/system-one`, `api/errors`,
  `models`.

The only live call in the code is `client.systemOne(...)` from the official
SDK. The repository has no credential, so the live adapter is tested with an
injected fake `fetch` that follows the documented shapes. A production smoke
test with a real key remains for the operator.

## Architecture

```
frontend (src/ai/*)                  services/ai-gateway
  contracts.ts  ── wire contract ──▶  domain/contracts.ts
  evidence.ts   ── report → evidence domain/evidence.ts
  transport.ts  ── HTTP / offline ─▶  server/http.ts
  client.ts     ── no mutation ───▶   services/interpretation.service.ts
                                      domain/decision-model.ts
                                      adapters/jev.adapter.ts  (only SDK import)
                                      adapters/mock.adapter.ts
```

Dependency rules:

- The service depends on `DecisionModel<Input, Output>`, not on a vendor.
- `@typesafe-ai/sdk` is imported in exactly one file: `adapters/jev.adapter.ts`.
- The browser never imports server code and never holds a TypeSafe key.
- Engineering values are read from the report and never written back.
- The Forge resolver is unchanged. The gateway is a separate process.

```ts
interface DecisionModel<Input, Output> {
  evaluate(input: Input): Promise<Output>;
}
```

## Versioning

| Constant | Value |
|---|---|
| `AI_CONTRACT_VERSION` | `1` |
| `AI_MODEL_VERSION` | `flly-ai-1` |
| `AI_GATEWAY_NAME` | `flly-ai-gateway` |
| `AI_GATEWAY_VERSION` | `0.1.0` |

Every success and error envelope carries the contract version and gateway
identity. Each result carries `meta.authoritativeSource = "deterministic-engine"`,
a disclaimer, and a warning list.

## Capabilities

| Capability | Typed questions | Result |
|---|---|---|
| `explain-diagnostics` | `choice` driver per finding, `noul` consistency | Explanations with drivers, confidence, review flags, deterministic summary |
| `rank-investigations` | `score` per path | Ordered paths with derived weights and confidence |
| `map-concept` | `choice` concept, `noul` scope and per-record relevance | Concept id, in-scope probability, related record ids |
| `structure-comparison` | `noul` specificity, `score` clarity, `noul` per item | Resolved component/metric ids or a clarification request |

Jev produces no strings. All user-facing sentences are composed in code from
counts, labels, and thresholds: **Jev selects, FLLY writes.** Two generated
sentinels let the model decline ("no supplied concept fits", "none of the
supplied concepts addresses this question") without colliding with supplied
ids.

## Grounding, safety, and review

1. **Allowlists.** The model may only name ids supplied in the request. Anything
   else is dropped into `ungrounded` with `UNGROUNDED_OUTPUT_DROPPED`.
2. **Type validation.** A response that does not match the answer contract is a
   controlled `AI_MALFORMED_OUTPUT`; a wrong-typed answer is dropped and the
   item is marked for review.
3. **Confidence routing.** Confidence below `0.6` sets `reviewRequired` and
   emits `LOW_CONFIDENCE`. A `noul` below `0.6` is not relevant.
4. **Untrusted evidence.** Text is NFC-normalised, stripped of control
   characters, and escaped for `&`, `<`, and `>`, so a diagnostic cannot close
   an `<evidence>` block or forge a new one. Escaping, truncation, and dropped
   answers are reported in `meta.warnings`.
5. **Bounds.** At most 48 evidence items, 1 200 characters per item, and 24 000
   characters of state; 12 concepts/investigations/records/components, 8
   metrics, 6 findings. All limits are validated and flagged when hit.
6. **No calculus.** No lift, drag, mass, centre-of-gravity, or performance value
   is computed or altered. The disclaimer says so on every result.

## Modes and failure behaviour

`FLLY_AI_MODE` selects one of three behaviours:

| Mode | Provider ready | Provider fails | Result |
|---|---|---|---|
| `mock` | ignored | not attempted | labelled mock, `MOCK_ADAPTER` |
| `auto` | yes | falls back | labelled mock, `AI_UNAVAILABLE` + `MOCK_ADAPTER` |
| `auto` | no key | not attempted | labelled mock, `NO_API_KEY` + `MOCK_ADAPTER` |
| `live` | yes | controlled error | no fallback |
| `live` | no key | not attempted | `AI_UNAVAILABLE`, no fallback |

The mock is deterministic (FNV-1a over the question name, state, and salt) and
is never described as live model output. In `auto`, a fallback is always
announced in both `meta.mode` and warnings. In `live`, the gateway fails hard
rather than silently returning a mock answer.

A gateway timeout (9 s default) wraps every model call, including the fallback,
and SDK retries are disabled by default so one call has one timeout and one
clear failure.

## HTTP surface

```
GET  /health
GET  /v1/ai/capabilities
POST /v1/ai/explain-diagnostics
POST /v1/ai/rank-investigations
POST /v1/ai/map-concept
POST /v1/ai/structure-comparison
```

Envelopes:

```json
{ "contractVersion": 1, "gateway": { "name": "flly-ai-gateway", "version": "0.1.0" }, "data": {} }
{ "contractVersion": 1, "gateway": { "name": "flly-ai-gateway", "version": "0.1.0" }, "error": { "code": "INVALID_INPUT", "message": "..." } }
```

Status mapping: `INVALID_INPUT` 400, `UNAUTHORIZED` 401, `NOT_FOUND` 404,
`METHOD_NOT_ALLOWED` 405, `PAYLOAD_TOO_LARGE` 413, `AI_MALFORMED_OUTPUT` 502,
`AI_UNAVAILABLE` 503, `AI_TIMEOUT` 504, `INTERNAL` 500.

- Bearer token required on `/v1/ai/*` when `FLLY_AI_GATEWAY_TOKEN` is set;
  `/health` stays open. Comparison is length-checked and byte-wise to avoid an
  obvious timing oracle.
- A non-loopback bind without a token is a configuration error.
- A body over `FLLY_AI_MAX_BODY_BYTES` (256 KiB default) returns 413.
- `Cache-Control: no-store` on every response; optional single-origin CORS.
- Provider bodies, headers, and keys are never returned or logged. Failures are
  reduced to an error class or status code before becoming a message.

## Frontend integration

The AI panel is mounted on the diagnostics view, beside the findings:

- `src/ai/contracts.ts` — wire types, version and warning codes.
- `src/ai/evidence.ts` — pure projection of an `AnalysisReport` into evidence;
  concept allowlist of ten FLLY engineering categories.
- `src/ai/transport.ts` — `HttpAiTransport` and `OfflineAiTransport`, with an
  injectable `fetch` and a client timeout. No gateway configured means no
  fabricated answer.
- `src/ai/client.ts` — refuses an empty report before any call; never mutates
  the report.
- `AiInterpretationPanel.tsx` — manual call, live/mock badge, warnings, review
  flags, confidence, uncertainty, disclaimer.

The UI shows `Jev live` or `Mock — not live` from `meta.mode`. An AI outage only
disables the interpretation button; assembly, flight simulation, and diagnostics
remain fully functional.

## Verification

Commands, from `services/ai-gateway` and `static/hello-world`:

```sh
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 test
corepack pnpm@10.18.0 build
corepack pnpm@10.18.0 test:built
corepack pnpm@10.18.0 demo
```

- Gateway: 47 tests — validation, escaping and tag-injection, truncation,
  allowlist grounding, wrong answer types, malformed output, timeout, `auto`
  fallback versus `live` hard failure, fake-`fetch` mapping of success/401/429/
  transport errors, HTTP auth/body limit/method/route/CORS/status mapping, no
  key leakage, no input mutation.
- Frontend: 186 tests total, including 11 new AI tests — evidence projection,
  id matching, transport parsing/error/contract-mismatch/timeout, offline
  transport honesty, no-mutation, and empty-report refusal.
- Typecheck, build, built tests, and the mock demo all pass.

## Acceptance evidence

| Criterion | Evidence |
|---|---|
| Official JEV SDK/API verified before adapter | Published docs and `@typesafe-ai/sdk@0.7.0` declarations; no invented endpoint |
| Vendor-neutral decision boundary | `DecisionModel<Input, Output>`; only one SDK import, in `jev.adapter.ts` |
| Mock clearly labelled | `provider: "mock"`, `model: "mock-jev-1"`, `MOCK_ADAPTER` warning, UI badge |
| AI does not override engineering | `authoritativeSource = "deterministic-engine"`; no mutation tests; panel mounted beside report |
| Grounding | Allowlist enforcement, `ungrounded`, `UNGROUNDED_OUTPUT_DROPPED` test |
| Failure and fallback | Timeout, `AI_MALFORMED_OUTPUT`, `auto` fallback, `live` hard fail, `NO_API_KEY` |
| No frontend vendor secret | Key read only by gateway config; frontend contract has no key field |
| Untrusted content handled | Escaping/tag-injection tests; control chars stripped; size caps |
| Core workflow survives AI failure | Offline transport, error state, manual call, UI never gates engineering views |
| Badges and status visible | `meta.mode` drives live/mock badge; health reports readiness |

## JevStation adapter

JevStation is an independent workspace that meters Jev and compatible decision
models at `POST https://jevstation.com/api/v1/systemone`. Its keys are not valid
on TypeSafe's own `api.typesafe.ai` endpoint. A dedicated adapter
(`src/adapters/jevstation.adapter.ts`) calls JevStation directly with a typed
fetch, unwraps `{ code, message, data }`, and maps `choice`, `score` and `noul`
answers onto the same vendor-neutral `DecisionModel` contract. Configure with
`JEVSTATION_API_KEY`, `JEVSTATION_BASE_URL` and `JEVSTATION_MODEL`.

Verified live: `provider: typesafe-jev`, `mode: live`, `model: jev-1.14.0`,
grounded driver selection and confidence routing on a supplied diagnostic.

## Limitations

- No live provider call: no credential is committed. The live adapter is typed
  and fake-transport tested, but a real smoke test is an operator step.
- The mock answers are deliberately arbitrary; they test plumbing, not
  aerospace judgement.
- Jev selects from supplied ids; it does not cite documents, read the catalogue,
  or discover concepts outside the allowlist.
- The frontend gateway token, if used, is a restricted gateway credential, not a
  TypeSafe key. Production should terminate authentication at a trusted proxy.
- One shared bearer token; no per-user identity or OAuth.
- No TLS termination in-process; a reverse proxy is expected.
- `forge lint` and live Forge network validation remain unavailable offline.

## Next phase

Phase 09 can add Atlassian integration without changing this contract. The
gateway's transport and decision boundary are independent of the Forge app; a
Jira issue can reference a report and an AI interpretation without treating AI
output as an engineering result.
