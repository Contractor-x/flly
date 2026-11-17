# FLLY

FLLY is an aerospace engineering education and aircraft design workspace built as an
Atlassian Forge Custom UI app. It lets a user assemble an airframe from a component
catalogue, inspect configuration properties, run a simplified deterministic flight
model, and review evidence-backed diagnostics.

The product specification and phase plan live in
[`docs/FLLY Complete Engineering.md`](docs/FLLY%20Complete%20Engineering.md).
Phase reports live in [`docs/phases`](docs/phases).

## Current status

| Phase | Status |
|---|---|
| 00 — Repository foundation | Implemented; Forge network validation pending |
| 01 — Application UI | Implemented |
| 02 — 3D environment | Implemented; Forge network validation pending |
| 03 — Component catalogue and assembly | Implemented; Forge network validation pending |
| 04 — Engineering engine | Implemented; Forge network validation pending |
| 05 — Flight simulation | Implemented; Forge network validation pending |
| 06 — Diagnostics and analysis | Implemented; Forge network validation pending |
| 07 — Aerospace MCP service | Implemented; service tests and stdio/HTTP integration passing |
| 08 — AI and JEV | Implemented; gateway and frontend tests passing, live provider call pending |
| 09 — Atlassian integration | Implemented; deployed to development and installed on a demo Jira site |
| 10 | Not started |

The current catalogue is an explicitly labelled **illustrative seed dataset**. Its
masses, coefficients, and sources are educational estimates, not manufacturer
specifications. The engineering layer is deterministic and unit-checked, but its
coefficients and assumptions are still educational estimates. The flight simulation
is a bounded, deterministic point-mass model with typed telemetry and explicit failure
states. It is an educational model, not a six-degree-of-freedom or airworthiness tool.

## Architecture boundaries

- The aircraft configuration model is the source of truth.
- Three.js renders the configuration; it does not own engineering data.
- The engineering and simulation modules are plain TypeScript and must not import React
  or Three.js.
- The Aerospace MCP server is a separate service from Forge resolvers and from
  Atlassian Forge MCP (`services/aerospace-mcp`).
- The AI gateway is a separate process (`services/ai-gateway`); the TypeSafe key
  never reaches the browser or a Forge resolver.
- Jev selects from supplied identifiers; FLLY writes the prose. AI may explain
  evidence but may not calculate, change, or replace deterministic results.
- Jira access runs through Forge resolvers with `api.asUser()`; Atlassian
  permissions are enforced server-side and no Jira credential reaches the browser.

## Requirements

- Node.js 24
- pnpm 10.18.0 (pinned in `static/hello-world/package.json`)
- Atlassian Forge CLI

## Development

Install dependencies:

```sh
cd static/hello-world
corepack pnpm@10.18.0 install
```

Run the local Vite server:

```sh
cd static/hello-world
corepack pnpm@10.18.0 start
```

The app can be previewed standalone at `http://localhost:3000`. It detects the absence
of the Forge bridge and shows **Preview mode**. The bridge is loaded dynamically so the
UI remains usable outside an Atlassian product.

Run the Forge tunnel from the repository root in a separate terminal:

```sh
forge tunnel
```

Custom UI tunneling is supported in Chrome and Firefox. If `manifest.yml` changes, run
`forge deploy` so the tunnel picks up the change.

## Quality checks

```sh
cd static/hello-world
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 lint
corepack pnpm@10.18.0 test
corepack pnpm@10.18.0 build
```

The production build is written to `static/hello-world/build`, matching the `main`
resource path in `manifest.yml`.

## Aerospace MCP service

`services/aerospace-mcp` is a standalone MCP service over the aerospace
knowledge base. It exposes ten read-only tools, seven fixed resources, three
resource templates, and five evidence-first prompts over stdio or authenticated
Streamable HTTP.

```sh
cd services/aerospace-mcp
corepack pnpm@10.18.0 install
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 test
corepack pnpm@10.18.0 build
corepack pnpm@10.18.0 demo
```

HTTP mode requires `FLLY_MCP_AUTH_TOKEN` and refuses to start without it. See
[`services/aerospace-mcp/README.md`](services/aerospace-mcp/README.md) for the
tool contract, transport details, client configuration, and security notes.

## AI gateway

`services/ai-gateway` is a standalone decision-support service. It offers four
capabilities — explain diagnostics, rank investigations, map a concept, and
structure a comparison — over a vendor-neutral `DecisionModel` boundary. The
TypeSafe Jev adapter is isolated in one file; a deterministic, clearly labelled
mock covers local development and tests. Live, auto-fallback, and mock-only
modes are selected with `FLLY_AI_MODE`.

```sh
cd services/ai-gateway
corepack pnpm@10.18.0 install
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 test
corepack pnpm@10.18.0 build
corepack pnpm@10.18.0 demo
```

The diagnostics view mounts the AI panel beside the findings. With no gateway
URL configured it shows **Not connected** rather than a fabricated answer; an
AI failure never disables assembly, simulation, or diagnostics. See
[`services/ai-gateway/README.md`](services/ai-gateway/README.md) for the wire
contract, grounding rules, security notes, and configuration.

## Jira integration

The Jira view is live when FLL runs inside an Atlassian Jira site. Forge
resolvers associate a configuration with a project, create investigation issues
from selected deterministic findings, link reports to existing issues, and
return issue status. Jira permissions are enforced with `api.asUser()`; only
three scopes are requested (`read:jira-work`, `write:jira-work`, `storage:app`).
In standalone preview the view states that it is not connected and shows no
fetched Jira data.

```sh
# Root (Forge app)
corepack pnpm@10.18.0 test
forge lint

# Custom UI
cd static/hello-world
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 test
corepack pnpm@10.18.0 build
```

See [`docs/phases/PHASE_09_ATLASSIAN_INTEGRATION.md`](docs/phases/PHASE_09_ATLASSIAN_INTEGRATION.md)
for resolver contracts, storage keys, ADF issue content, and error handling.

## Deploy to Jira

The Forge CLI must be logged in to your Atlassian account. Deploy to a
development environment and install on a dedicated Jira test site first:

```sh
# From the repository root
forge lint
forge deploy --environment development --non-interactive
forge install --environment development \
  --site <your-site>.atlassian.net --product Jira \
  --non-interactive --confirm-scopes
```

Then open the app from Jira's Apps menu. To update an existing installation,
run `forge install --upgrade --environment development --site <your-site>`.

FLL is currently deployed to the **development** environment and installed in
Jira on the demo site `one-atlas-pupy.atlassian.net` (expires 2027-02-15). Open
that site, go to **Apps**, and launch FLL. To use your own Jira site, run the
install command above with your site URL.
The Forge app ID is preserved:
`ari:cloud:ecosystem::app/434645b6-7c26-4dab-bd0a-8218f2d4b4fe`.

## Notes

- Do not commit secrets. Forge-managed values belong in `forge variables`; only public
  `VITE_` variables are exposed to the browser.
- `/docs/phases/PHASE_00_FOUNDATION.md` records the repository audit and remaining
  network-dependent validation.
- `/docs/phases/PHASE_03_COMPONENT_CATALOGUE.md` records the catalogue schema, assembly
  model, override policy, and compatibility rules.
- `/docs/phases/PHASE_07_AEROSPACE_MCP.md` records the MCP service architecture,
  evidence contract, transports, and acceptance evidence.
- `/docs/phases/PHASE_08_AI_JEV.md` records the verified JEV contract, decision
  boundary, grounding and fallback rules, and acceptance evidence.
- `/docs/phases/PHASE_09_ATLASSIAN_INTEGRATION.md` records the verified Forge
  APIs, least-privilege scopes, resolver contract, and deployment steps.
