# Phase 00 — Repository Foundation

Status: **implemented, pending Forge-side verification**

## Objective

Stabilize the existing Forge repository and establish a maintainable
TypeScript/React foundation without implementing later-phase aircraft features.

## Audit findings (pre-change)

- Forge app identity: `ari:cloud:ecosystem::app/434645b6-7c26-4dab-bd0a-8218f2d4b4fe`
  (unchanged).
- Custom UI entry point is `static/hello-world/src/main.tsx`; Vite builds to
  `static/hello-world/build`, matching `manifest.yml`.
- The frontend was already TypeScript, but contained a large prototype UI and
  engine/simulation modules from later phases.
- 263 generated `src/subsystems/subsystem_*.ts` files existed. None were
  imported, and each contained the same placeholder formula. They were removed
  as generated filler, not working application code.
- No ESLint configuration or lint script existed.
- No test runner existed.
- `forge lint` could not reach Atlassian services from this environment
  (`ETIMEDOUT` / `fetch failed`).

## Changes

- Removed unused generated subsystem filler modules.
- Added ESLint configuration with TypeScript and React Hooks rules.
- Added `lint` script and pinned the frontend package manager to
  `pnpm@10.18.0` to match the lockfile/store in use.
- Added Vite client type declarations.
- Added root `.env.example` documenting the difference between Forge-managed
  secrets and public `VITE_` variables.
- Preserved the existing Forge app ID, module key, resolver, and build output
  path.

## Commands run

```sh
cd static/hello-world
pnpm typecheck
pnpm lint
pnpm build
```

```sh
cd <repo root>
forge lint
```

## Acceptance status

| Criterion | Status |
|---|---|
| Existing app ID unchanged | Pass |
| Frontend production build succeeds | Pass |
| Vite output matches Forge resource path | Pass |
| Type checking works | Pass |
| Linting works | Pass |
| Forge Bridge invocation works | Not verifiable offline |
| `forge lint` succeeds | Blocked by network timeout |
| No secrets committed | Pass |

## Migration risks

- The existing prototype UI/engine code implements later phases ahead of
  schedule and uses hardcoded aerodynamic values. Phase 01 replaces the shell
  with the specified workspace; Phase 03/04 replace the catalogue and
  engineering layers with provenance-aware, deterministic modules.
- Some prototype seed records contain invented manufacturer-style data. They
  must not be treated as verified and will be replaced in Phase 03.
- Forge validation must be rerun in an environment with Atlassian network
  access before deployment.

## Next phase

Phase 01 — Application UI shell and responsive workspace.
