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
| 07–10 | Not started |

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
- The future Aerospace MCP server remains a separate service from Forge resolvers.
- AI/JEV, when added, may explain evidence but may not replace deterministic results.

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

## Deploy

```sh
forge deploy
forge install
```

The Forge app ID is preserved:
`ari:cloud:ecosystem::app/434645b6-7c26-4dab-bd0a-8218f2d4b4fe`.

## Notes

- Do not commit secrets. Forge-managed values belong in `forge variables`; only public
  `VITE_` variables are exposed to the browser.
- `/docs/phases/PHASE_00_FOUNDATION.md` records the repository audit and remaining
  network-dependent validation.
- `/docs/phases/PHASE_03_COMPONENT_CATALOGUE.md` records the catalogue schema, assembly
  model, override policy, and compatibility rules.
