# Phase 03 — Component Catalogue and Assembly

Status: **implemented, pending Forge-side verification**

## Objective

Build the data-driven aircraft component catalogue and a serializable aircraft
assembly model, without changing the physics or simulation modules.

## Implemented

### Catalogue schema

`src/types/aerospace.ts` defines the catalogue contract and its constants:

- `COMPONENT_CATEGORIES`, `ATTACHMENT_KINDS`, and `VERIFICATION_STATUSES` as
  `as const` arrays with derived union types, so validation and UI options share
  one source.
- `CatalogueRecord` — identity, category, manufacturer/model, mass, dimensions,
  engineering properties, editable parameters, attachment interfaces,
  provenance, verification status, record version, licensing, correction
  history, and tags.
- `ComponentInstance` — catalogue reference plus captured catalogue version,
  instance mass, body-frame position/rotation/scale, attachment, and overrides.
- `ParameterOverride` — parameter, original value, override value, unit, reason,
  timestamp, and optional author.
- `AircraftConfiguration` — schema version, identity, components, derived mass
  and centre of gravity, and a monotonic revision counter.

### Catalogue strategy

`src/data/seedCatalogue.ts` provides **11 illustrative records** spanning all
eight categories:

| Category | Records |
|---|---|
| Wings | NACA 0012 reference wing, laminar-flow research wing |
| Fuselage | Composite tube, widebody concept |
| Engines | High-bypass turbofan, turboprop |
| Landing gear | Retractable tricycle gear |
| Propellers | Three-blade propeller |
| Control surfaces | T-tail empennage |
| Fuel systems | Bladder fuel system |
| Avionics | Integrated flight deck |

Every record carries:

- A source entry with title, organisation, and verification status.
- A `recordVersion` and licensing metadata.
- Correction history where a value was revised.
- Explicit units on every quantity.

No record claims `verified` status. All masses, coefficients, and performance
values are labelled `estimated`. The only external reference is the NACA 0012
airfoil **definition**, cited to the public-domain NACA Report 824; the report
explicitly states that the coefficients in the record are FLLY estimates rather
than values extracted from that report.

The seed library is deliberately small. The architecture supports many records;
the dataset exists to exercise structure, provenance, and versioning.

### Attachment interfaces

`src/domain/attachments.ts` provides:

- Category-to-attachment-kind mapping.
- Interface lookup by kind.
- Interface keys scoped by parent instance, so identical interface IDs on two
  parents remain distinct (`parentInstanceId::interfaceId`).
- Occupancy tracking across a configuration.
- Placement selection: the first free compatible interface on a suitable parent,
  or a documented default offset with an explanation when no parent exists.
- Sequential offsetting with a warning when every compatible interface is in
  use.

The baseline aircraft is assembled through `addComponent`, so a fresh baseline
has valid attachments by construction.

### Assembly operations

`src/domain/configuration.ts` provides:

- `addComponent` — placement, instance creation, and recomputed totals.
- `removeComponentWithReport` — cascade-aware removal that reports every removed
  instance so the UI can explain that a parent took its children with it.
- `replaceInstance` — instance replacement with totals refreshed.
- `computeMassProperties` — mass and centre of gravity from component positions.

Revision numbers increment on each mutation. Removed instances are gone from the
configuration, so no orphan attachment records survive a removal.

### Search and filtering

`src/domain/catalogue.ts` implements deterministic, case-insensitive search over
name, manufacturer, model, description, and tags, plus category and provenance
filters. Results are paged with bounded page size; out-of-range pages clamp to
valid values.

### Experimental overrides

`src/domain/overrides.ts`:

- Supported parameters are mass plus every property the record explicitly lists
  in `editableParameters`.
- Validation rejects unsupported parameters, non-finite values, unit
  mismatches, missing reasons, and overrides identical to the catalogue value.
- Each override stores the catalogue value as `originalValue` beside the new
  value, so both remain visible.
- Applying a mass override updates the instance mass used by totals and
  centre-of-gravity calculations.
- `effectiveRecord` returns a derived copy for display and tests; it is never
  written back to the catalogue.
- Reverting restores the catalogue value exactly.

### Compatibility checks

`src/domain/compatibility.ts` returns issues with a code, severity, title, and a
human explanation. Checks are pure and never mutate the configuration.

Codes:

- `missing-catalogue-record` (error)
- `catalogue-version-drift` (warning)
- `orphan-attachment` (error)
- `missing-attachment-interface` (error)
- `attachment-kind-mismatch` (warning)
- `shared-attachment` (warning)
- `unsupported-override` (error)
- `override-unit-mismatch` (error)
- `ineffective-override` (note)
- `unattached-component` (note)
- `fuselage-attached` (warning)
- `multiple-fuselages` (warning)
- `no-fuselage` (note)
- `missing-lifting-surface` (warning)

The baseline configuration reports no issues. A configuration is "compatible"
when it has no errors; warnings remain visible but do not block calculations.

### Serialization and versioned configurations

`src/domain/serialization.ts`:

- Schema version `1` with an export envelope (schema, timestamp, application).
- Structural validation of every field, including categories, attachment kinds,
  duplicate instance IDs, duplicate overrides, and override reasons.
- Derived totals are recomputed on read; disagreements produce a warning instead
  of silently trusting the file.
- Bare configurations are accepted with an envelope warning.
- Unknown schema versions are rejected on read and warned about in an envelope.
- Browser storage helpers save, list, load, and delete revisions.
- A corrupt index is ignored and rebuilt on the next save.
- Invalid configurations are never written to storage.

### Workspace UI

- **Parts library** — paged catalogue (6 per page) with text search, category
  chips, and a provenance filter. Each entry shows mass, record version, and a
  verification badge.
- **Inspector** — part preview versus installed part, dimensions, engineering
  properties, attachment parent/interface, provenance entries, licensing,
  correction history, compatibility issues, and the override editor. A back
  control returns to the aircraft summary.
- **Override editor** — original versus modified values, reason field, inline
  validation, revert, and a "catalogue unchanged" notice.
- **Compatibility list** — severity tones, explanations, and links to inspect
  the affected part.
- **Aircraft summary** — mass distribution with duplicate names numbered
  (`Name · 2`), compatibility counts, revision, schema, and coordinate frame.
- **Configurations dialog** — save revision, load, delete, export JSON, import
  JSON, and reset baseline, with storage availability handled explicitly.
- **Top bar** — revision, parts, total mass, unsaved-changes state, and
  compatibility health.
- **Toasts** — transient confirmation for saves, loads, removals, and overrides.

The three.js viewport, flight view, diagnostics, notes, and the Jira placeholder
from earlier phases are unchanged apart from receiving the assembled
configuration.

## Tests

```sh
cd static/hello-world
corepack pnpm@10.18.0 test
```

Result: **63 passed, 0 failed** (54 new Phase 03 tests, 9 from Phase 02).

New suites:

- `tests/catalogue.test.mts` (7) — provenance and units, category coverage, no
  false verification claims, paging bounds, stable paged membership, text,
  category, and provenance filters, and search across maker/model/tags.
- `tests/attachments.test.mts` (9) — category mapping, unique interfaces,
  parent-scoped keys, default placement with explanation, first-free interface
  selection, port/starboard engine order and sharing, occupancy tracking,
  baseline attachment integrity, and baseline derived totals.
- `tests/overrides.test.mts` (10) — supported parameter discovery, immutable
  originals, reason and target validation, unit mismatch rejection, original
  value capture, mass override isolation, replacement on re-apply, effective
  record derivation, revert, and formatting.
- `tests/compatibility.test.mts` (12) — clean baseline, purity, missing record,
  version drift, orphans, missing interface, shared interface, invalid
  overrides, ineffective overrides, multiple fuselages, missing wing, and
  per-instance filtering.
- `tests/serialization.test.mts` (16) — validation, lossless round-trip,
  override persistence, malformed input, schema rejection, duplicate IDs,
  missing units, missing reasons, recomputed totals, bare configurations,
  envelope schema warnings, storage save/list/load/delete, index upsert,
  refusal to save invalid data, corrupt-index recovery, and unknown saves.

Static checks:

```sh
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 lint
corepack pnpm@10.18.0 build
```

All pass. The production build emits the same three.js chunk warning as
Phase 02 (891.56 kB), which is expected for a single-bundle viewport.

## Browser verification

Headless Chromium against the production preview at 1600×1000:

- Baseline: revision 1, 7 parts, 2,970 kg, health "Compatible".
- Catalogue: 11 records, page 1 shows 6, page 2 shows 5, next disabled on the
  last page.
- Search and filters narrow results correctly.
- Part preview shows provenance and record stewardship.
- Adding a second turbofan attaches it to the starboard mount and raises the
  revision and totals.
- Override 850 kg → 900 kg updates the instance mass, totals, and shows the
  Experimental badge; the catalogue preview still reports 850 kg.
- Compatibility warning appears after removing the wing ("No wing installed",
  "1 warning").
- Save, list, reload, and restore of a revision works, including across a full
  page reload.
- Overrides survive a reload.
- Mobile viewport 430×932 has no horizontal overflow.
- 0 runtime exceptions.
- 0 external Atlassian requests.

Screenshots were captured during verification but are not committed.

## Deliberate limitations

- The catalogue is illustrative. It is not manufacturer data and must not be
  presented as such.
- Flight calculations still use the prototype engine with a fixed reference wing
  area (24.1 m²) and cruise thrust (27,000 N). Phase 04 replaces this with
  deterministic, unit-checked modules.
- Avionics and fuel-system records participate in mass and assembly checks but
  do not yet affect simulation.
- There is no catalogue editor UI; records are edited in source.
- Browser storage is per-browser. Export/import JSON is the portable path.
- `forge lint` cannot complete in this offline environment (it fetches Atlassian
  endpoints). Forge-side verification remains pending, as in Phases 00–02.

## Phase boundary

Phase 03 stops at the component and assembly model. It does not add aerodynamic
derivation, stability analysis, mission simulation, or AI interpretation. The
next phase replaces the prototype engineering engine.
