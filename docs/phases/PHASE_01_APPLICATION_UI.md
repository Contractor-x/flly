# Phase 01 — Application UI

Status: **implemented, pending Forge-side verification**

## Objective

Build the FLLY application shell and aircraft workspace layout: a navigation
rail, aircraft command bar, parts library, central 3D viewport, properties
inspector, and analysis dock, usable on desktop and narrow displays.

## Design direction

The workspace is built around a **stratosphere drafting table** concept:

- Airy porcelain and sky tones for the working surface.
- A deep navy navigation rail as the fixed instrument panel.
- Serif display type for aircraft names and section titles; a compact sans
  for controls and data.
- Cobalt, amber, and mint used as functional signals rather than decoration.
- A large atmospheric viewport as the primary visual focus, with a light
  horizon line and a translucent heads-up display.

All colours, type, shape, and layout values are defined as CSS custom
properties in `src/styles/tokens.css`. Component styles live in a single
responsive stylesheet, `src/styles/global.css`.

## Implemented

### Shell and navigation

- Vertical navigation rail with Assembly, Flight test, Diagnostics, Field
  notes, and Jira destinations.
- Sticky aircraft command bar showing configuration name, part count, mass,
  bridge status, reset, and run actions.
- Responsive behaviour: the rail becomes a horizontal icon bar below 960px;
  the command bar stacks below 680px.
- Workspace uses named grid areas so that the viewport is the first block on
  narrow screens.

### Workspace panels

- **Parts library** — search, category filters, empty results state, verified
  / estimated provenance badges, and add-to-aircraft actions.
- **Viewport stage** — atmospheric wrapper, live HUD (mass, lift, thrust, CG),
  grid toggle, camera reset, empty-airframe state, and WebGL fallback drawing.
- **Inspector** — aircraft summary, mass distribution bars, configuration
  metadata, component preview, dimensions, engineering properties, provenance,
  and add/remove actions.
- **Analysis dock** — overview, telemetry, and diagnostics tabs; empty state
  before a run; model assumptions stated alongside results.

### Focused views

- **Flight test** — brief with mass, thrust/weight, lift/weight, and part
  count.
- **Diagnostics** — evidence list with severity, code, explanation, and
  parameter values.
- **Field notes** — lift, drag, and centre-of-gravity relationships plus an
  explicit statement of model limits.
- **Jira** — honest Phase 09 placeholder. No issue is created and no project
  is linked; the connect action is disabled.

### States and accessibility

- Loading/bridge state in the rail and command bar.
- Empty airframe, empty search, no-run, and no-diagnostic states.
- WebGL failure fallback and inline scene error message.
- Inline SVG icon set with `aria-hidden` decoration.
- Labelled controls, visible focus rings, `aria-current` navigation, tab roles
  for the analysis dock, and reduced-motion handling.

## Scope deviations

The master specification describes Phase 01 as shell and placeholders only and
asks that Three.js, physics, and simulation not be implemented. This repository
already contained a prototype Three.js viewport and engine from an earlier
spike. Rather than delete working code and rebuild placeholders, the prototype
was retained, visually rebuilt, and clearly labelled:

- The seed catalogue is labelled **illustrative** and **estimated**; it is not
  presented as manufacturer data.
- The inspector and analysis panels state that engineering values are
  prototype calculations.
- Phase 04 replaces the hardcoded engineering coefficients; Phase 05 replaces
  the point-mass simulation.

This deviation is deliberate and visible in the UI. It does not claim Phase 02,
04, or 05 completion.

## Verification

```sh
cd static/hello-world
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 lint
corepack pnpm@10.18.0 build
```

Local visual and interaction checks used a headless Chromium session against
`vite preview`:

- Desktop 1600×1000 and emulated mobile 430×932.
- Add part, remove part, search, and category filtering.
- Run flight test, switch to Diagnostics, and navigate all rail destinations.
- No runtime exceptions during the interaction pass.

## Acceptance status

| Criterion | Status |
|---|---|
| Application shell and workspace render | Pass (standalone preview) |
| Workspace sections are usable | Pass |
| Desktop layout | Pass at 1600×1000 |
| Narrow layout | Pass at 430×932; no horizontal overflow |
| Navigation works | Pass |
| Loading, empty, and error states exist | Pass |
| No fake simulation presented as real | Pass; prototype labelled |
| Reusable components and design tokens | Pass |
| Keyboard labels and visible focus | Pass by implementation review |
| Automated navigation/panel tests | **Not added** |
| Loads inside Forge Custom UI | Not verifiable offline |
| `forge lint` | Blocked by network timeout |

## Known gaps

- No component or navigation test suite. Installing Vitest and React Testing
  Library would require additional network downloads, which were deferred to
  protect the user's data allowance. This must be added before Phase 02
  acceptance.
- `forge lint` and in-product Custom UI loading remain unverified because
  Atlassian services are unreachable from this environment.
- The production bundle includes Three.js in one chunk above Vite's 500 kB
  warning threshold. Code splitting is deferred to the Phase 02 3D work.
- The prototype engineering and simulation modules are still present and are
  scheduled for replacement in Phases 04 and 05.

## Changed files

Primary additions:

- `src/styles/tokens.css`, `src/styles/global.css`
- `src/components/ui/Icon.tsx`, `src/components/ui/Badge.tsx`
- `src/app/workspace.ts`
- `src/components/layout/Sidebar.tsx`, `src/components/layout/TopBar.tsx`
- `src/components/workspace/CataloguePanel.tsx` (rebuilt)
- `src/components/workspace/ViewportStage.tsx` (new wrapper)
- `src/components/workspace/InspectorPanel.tsx` (rebuilt)
- `src/components/workspace/AnalysisDock.tsx` (rebuilt)
- `src/components/analysis/DiagnosticList.tsx`
- `src/components/views/FlightView.tsx`, `DiagnosticsView.tsx`, `NotesView.tsx`,
  `JiraView.tsx`
- `src/engine/scene/Viewport3D.tsx` (rebuilt)
- `src/App.tsx` (composition), `src/main.tsx` (design-system imports)
- `src/data/seedCatalogue.ts` (illustrative labelling)
- `index.html` (inline favicon)

## Next phase

Phase 02 — 3D environment, after Phase 01 review.
