# Phase 09 — Atlassian Integration

Status: **implemented; deployed to development and installed on an Atlassian demo Jira site; interactive issue workflow not yet exercised by a user**

This document defines the FLL Jira integration: its verified Forge APIs, the
least-privilege manifest, the server-side resolver contract, the authorization
model, and the frontend workflow. It is implemented in the existing Forge app;
the app ID is unchanged.

## Objective

Connect FLL's engineering workflow to Jira through the existing Forge
application so that a configuration, its deterministic report, and the Jira
issue that tracks the investigation stay in the same loop. Jira permissions are
enforced by Atlassian, not re-implemented in the browser.

## What was verified before implementation

The official Forge documentation was read directly; no API was guessed.

- `permissions.scopes` in `manifest.yml` declares OAuth 2.0 scopes. Classic
  Jira scopes are recommended: `read:jira-work`, `write:jira-work`.
- `@forge/kvs` is the current hosted Key-Value Store and requires the
  `storage:app` scope. Queries use `WhereConditions.beginsWith(...)`, `limit`
  (max 100), and return `{ results, nextCursor }`.
- `@forge/api` provides `api.asUser().requestJira(path, options)`. `asUser`
  makes the call as the current user, so Atlassian permission checks apply.
- Paths must be built with the `route` tagged template; it blocks traversal and
  encodes query parameters.
- Jira Cloud v3 descriptions and comments use Atlassian Document Format (ADF),
  not HTML.
- Verified endpoints used here: `GET /rest/api/3/serverInfo`,
  `GET /rest/api/3/project/search`,
  `GET /rest/api/3/issue/createmeta/{projectKey}/issuetypes`,
  `GET /rest/api/3/issue/{key}`,
  `POST /rest/api/3/issue`,
  `POST /rest/api/3/issue/{key}/comment`.
- `@forge/bridge` `invoke` returns either the resolver body directly or a
  `{ body, metadata }` wrapper (for rate-limit metadata). Both shapes are
  handled by the client transport.

`forge lint` was run against the completed app and reported **no issues**.

## Manifest and least privilege

```yaml
permissions:
  scopes:
    - read:jira-work
    - write:jira-work
    - storage:app
```

No Confluence scope, no admin/configuration scope, no offline impersonation,
and no external fetch permission were added. Jira permissions still control
access to data: a scope grants potential access, it does not override a user's
Browse Projects permission.

App identity is preserved:
`ari:cloud:ecosystem::app/434645b6-7c26-4dab-bd0a-8218f2d4b4fe`.

## Architecture

```
Custom UI (static/hello-world)
  src/jira/contracts.ts    versioned wire contract
  src/jira/client.ts       report -> typed payload, resolver routing
  src/jira/transport.ts    Forge bridge / honest standalone transport
  components/views/JiraView.tsx

Forge resolver (src/)
  index.js                 stable handler export
  forge/resolvers.js       composition root: adapters -> service
  forge/service.js         validation, authorization, orchestration
  forge/jira-client.js     ONLY module importing @forge/api
  forge/storage.js         ONLY module importing @forge/kvs
  forge/document.js        deterministic ADF builders
  forge/contracts.js       wire constants and validators
  forge/errors.js          controlled, non-leaking errors
```

The service layer is transport-independent and testable with injected fakes.
The vendor/Forge modules are isolated so local `node --test` never loads them.

## Resolver contract

All resolvers take `{ payload }` and return a versioned envelope:

```json
{ "contractVersion": 1, "data": {} }
{ "contractVersion": 1, "error": { "code": "FORBIDDEN", "message": "..." } }
```

| Resolver | Purpose |
|---|---|
| `fllyJiraGetContext` | Site identity and projects the user can browse |
| `fllyJiraGetIssue` | Bounded issue context and status, or `found: false` |
| `fllyJiraListIssueTypes` | Issue types available in a project (no subtasks) |
| `fllyJiraAssociateConfiguration` | Bind a configuration id to a project key |
| `fllyJiraGetAssociation` | Read the stored binding |
| `fllyJiraCreateInvestigation` | Create a Jira issue from selected findings |
| `fllyJiraLinkReport` | Comment a labelled report link on an existing issue |
| `fllyJiraListLinks` | List stored report links for a configuration |

### Authorization and validation

- Every Jira call uses `api.asUser()`; Atlassian enforces the caller's rights.
- Before creating an issue, the resolver re-reads the project's issue types and
  requires the chosen type id to be present. Before linking, it re-reads the
  issue and refuses if it is no longer visible.
- Project keys, issue keys, configuration ids, finding codes, and the report
  payload are validated on the server. Unknown report fields are discarded;
  strings are bounded; numeric evidence must be finite.
- Paths use `route`; a crafted key such as `../../etc/passwd` is rejected before
  any Jira call.
- Errors are reduced to stable codes: `INVALID_INPUT`, `UNAUTHORIZED`,
  `FORBIDDEN`, `NOT_FOUND`, `RATE_LIMITED`, `UPSTREAM_ERROR`, `STORAGE_ERROR`,
  `INTERNAL`. No provider body, header, stack trace, or credential is returned.

## Storage model

Keys are installation-scoped by Forge:

- `flly:jira:config:{configurationId}` — project association.
- `flly:jira:report:{configurationId}:{reportId}` — report link with issue
  context, checksum, kind, finding codes, and timestamp.

Only a compact summary and a SHA-256 checksum are stored, never a full report
or a document. Lists are capped (links 50, projects 25, issue types 20).
`kvs.query()` is eventually consistent; `kvs.get()` is strictly consistent.

## Issue content

Descriptions and comments are built as structured ADF from deterministic report
fields. A diagnostic string becomes a `text` node; it can never become a Jira
macro, mention, or status element. Each investigation issue includes:

- configuration id, revision, and model versions;
- the flight condition;
- only the selected findings with their measured evidence;
- model limitations;
- a SHA-256 traceability checksum and the label `flly-deterministic-engine`;
- an explicit note that this is a simplified model, not an airworthiness finding.

AI output is not included in Jira issues during Phase 09. Engineering values
remain the only facts written to an issue.

## Frontend behaviour

- The Jira view shows live projects, associations, issue types, and links only
  when Forge reports a connected context. Standalone preview shows a clearly
  labelled "Not connected" card and fetches nothing.
- Issue creation is an explicit user action with a selected finding subset.
- Issue status can be refreshed on demand via `fllyJiraGetIssue`.
- Permission and rate-limit errors are shown with safe, actionable messages.
- The transport handles both `invoke` response shapes and contract mismatches.

## Verification

```sh
# Root (Forge app)
corepack pnpm@10.18.0 test        # 17 resolver tests
forge lint                        # No issues found

# Custom UI
cd static/hello-world
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 test        # 193 tests total, 7 new Jira tests
corepack pnpm@10.18.0 build
```

The resolver suite covers input validation, key-format rejection, bounded
limits, authorization re-checks, ADF structure and injection safety, association
and link persistence, error mapping, and no-mutation guarantees.

## Acceptance evidence

| Criterion | Evidence |
|---|---|
| Configurations associate with Jira projects | `fllyJiraAssociateConfiguration` + KVS test |
| Reports create investigation issues | `fllyJiraCreateInvestigation` + ADF assertion tests |
| Reports link to existing issues | `fllyJiraLinkReport` + access re-check test |
| Issue context and status displayed | `fllyJiraGetIssue`, on-demand refresh in the UI |
| Permission failures handled safely | `FORBIDDEN`/`UNAUTHORIZED` codes, no leaked bodies |
| Resolvers validate and authorize | Server-side validators, `route`, `asUser`, re-checks |
| Existing Forge identity unchanged | `manifest.yml` app ID preserved |
| Least-privilege scopes | Three scopes only; no Confluence scope |

## Deployment

The app must be deployed and installed before the Jira view becomes live:

```sh
# From the repository root
forge lint
forge deploy --environment development --non-interactive
forge install --environment development --site <your-site>.atlassian.net \
  --product Jira --non-interactive --confirm-scopes
```

This was performed during Phase 09 verification:

- `forge lint` — no issues found.
- `forge deploy --environment development --non-interactive` — deployed app
  version 2.0.0 (also reported eligible for the Runs on Atlassian program).
- `forge install --environment development --site one-atlas-pupy.atlassian.net
  --product Jira --non-interactive --confirm-scopes` — installed successfully
  with exactly the three declared scopes.
- `forge install list` — installation `22355ea1-d26f-46f7-849d-e03b727cb7f9`,
  development environment, Jira on `one-atlas-pupy.atlassian.net`, up to date.

The demo site expires 2027-02-15. Install to production only after the
interactive workflow has been verified on a dedicated test site.

## Jira surfaces

Three modules expose FLLY inside Jira:

| Module | Where it appears |
|---|---|
| `global:fullPage` | Direct full-page URL |
| `jira:globalPage` | **Apps** section of the main Jira navigation, titled FLLY |
| `jira:dashboardGadget` | **Dashboards → Add gadget → FLLY aircraft summary** |

The dashboard gadget renders a compact summary (configuration, revision, part
count, mass, configuration status) and a link to the full workspace. Its edit
view submits a 15-minute refresh interval. It never renders the 3D viewport.

## AI inside Jira

The AI panel uses `ForgeBridgeAiTransport` in Jira. Two resolvers are defined:

- `fllyJevStatus` — reports whether `JEVSTATION_API_KEY` is configured
- `fllyJevExplain` — validates evidence, asks JevStation for at most three
  Choice questions (one credit), drops ungrounded ids, and composes the summary
  deterministically

The key is stored as a Forge environment variable (`forge variables set`), never
in the browser bundle. Egress to `https://jevstation.com` is declared in the
manifest. The local gateway remains available for standalone development.

## Demo features

- Flight test: runnable for any built aircraft, with runway, cruise altitude
  and cruise duration controls; animated flight profile from recorded telemetry;
  key event log and telemetry table.
- Flight test → Jira: "Send findings to Jira" creates an investigation issue
  from the current report using the configuration's project association.
- Diagnostics: Jev-selected drivers produce deterministic suggested actions.
- Build score: a clearly-labelled demo metric rewarding mixed-source builds,
  thrust-to-weight and few findings. It is not an engineering certification.

## Extended Atlassian surfaces

Four new Forge modules make FLLY native to Jira rather than a separate page:

- `jira:issuePanel` — FLLY build dossier for the current issue (configuration,
  checksum, finding codes, provenance note)
- `jira:issueContext` — compact lozenge showing build status in the sidebar
- `jira:command` — `FLLY: Open aircraft workspace` in the command palette
- `jira:projectPage` — per-aircraft programme page with Build and Parts subpages

Each module reuses the single Custom UI bundle, discriminating on
`view.getContext().moduleKey`.

## Research-driven features

Findings from Arrowair, AeroCommons and Nurbly were adapted where Atlassian
allows:

- **Arrowair**: first-flight gate discipline (release readiness checklist),
  flight-log analysis with multi-channel replay, modular configurator and
  generation comparison (A/B aircraft table).
- **AeroCommons**: provenance/licensing posture and the "merged is not shipped"
  release guard, now surfaced in the Jira release-readiness card.
- **Nurbly**: CAD-style analysis overlays (clip planes, wireframe), face-level
  review inspiration applied as "put this research into the Jira issue you
  already work in", and A/B geometry-style numeric deltas.

## Access URL

Forge global full-page modules use this URL format:

```
https://<site-hostname>/apps/full-page/<installation-id>/<route-prefix>
```

For the demo Jira site and current installation:

```
https://one-atlas-pupy.atlassian.net/apps/full-page/22355ea1-d26f-46f7-849d-e03b727cb7f9/hello-world
```

The older `plugins/servlet/ac/...` URL does not open this module and appears
blank.

## Limitations

- The app is installed on a live demo Jira site, but no interactive issue
  creation or linking was performed during implementation; those paths are
  covered by injected-fake tests and `forge lint`.
- One shared installation store; associations are scoped to the installation,
  not to an individual user, but every Jira action re-checks the caller.
- Issue status is a snapshot in the link list; use "Refresh status" for current
  data.
- No issue transitions, attachments, or Confluence pages are created.
- No offline user impersonation or scheduled Jira actions.
