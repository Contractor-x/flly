# Phase 04 — Engineering Engine

Status: **implemented, pending Forge-side verification**

## Objective

Replace the prototype calculation spike with a deterministic, independently
testable engineering layer that validates its inputs, distinguishes an
unavailable value from zero, and explains where every number came from.

## Implemented

### Module map

All calculation code is plain TypeScript under `src/engine/engineering/` and
imports neither React nor Three.js.

| Module | Responsibility |
|---|---|
| `constants.ts` | Definitional constants: standard gravity, ISA values, air properties, thin-airfoil slope, Oswald efficiency |
| `units.ts` | Unit registry, normalisation, dimension checks, conversion to canonical units |
| `result.ts` | `ScalarResult`, structured issues, analysis status, provenance attachment |
| `atmosphere.ts` | International Standard Atmosphere, troposphere |
| `aerodynamics.ts` | Lift curve, lift and drag coefficients, lift and drag forces |
| `massProperties.ts` | Total mass, weight, three-dimensional centre of gravity |
| `propulsion.ts` | Thrust and fuel flow |
| `forceBalance.ts` | Net forces, ratios, specific excess power |
| `aircraftModel.ts` | Resolves a configuration and catalogue into explicit model inputs |
| `analysis.ts` | Runs the model and assembles values, issues, and provenance |
| `index.ts` | Public exports |

`src/engine/engineeringEngine.ts` is now a thin facade. It re-exports the
engineering API, keeps `CalculationResult` as an alias for `EngineeringAnalysis`,
and exposes `calculateAircraftPerformance(configuration, catalogue, condition)`.

### Canonical units

Every quantity is converted to one canonical SI unit before calculation:

| Dimension | Canonical unit |
|---|---|
| length | m |
| mass | kg |
| force | N |
| area | m² |
| speed | m/s |
| density | kg/m³ |
| power | W |
| pressure | Pa |
| temperature | K |
| angle | rad |
| specific fuel consumption | kg/(N·s) |

Unit strings are normalised for case, spacing, superscripts, and separators, so
`m²`, `m2`, and `M^2` resolve to the same definition. Unknown units and
dimension mismatches return structured errors (`unknown-unit`,
`dimension-mismatch`, `invalid-value`) rather than a guessed conversion.
Temperature conversions honour their offsets.

### Equations

\[
T = T_0 - Lh \qquad
p = p_0 \left(\frac{T}{T_0}\right)^{g/(LR)} \qquad
\rho = \frac{p}{RT} \qquad
a = \sqrt{\gamma RT}
\]

\[
L = \tfrac{1}{2}\rho V^2 S C_L
\]

\[
D = \tfrac{1}{2}\rho V^2 S \left(C_{D0} + \frac{C_L^2}{\pi A e}\right)
\]

\[
W = m g
\]

\[
x_{CG} = \frac{\sum_i m_i x_i}{\sum_i m_i}
\]

The centre of gravity is computed independently for `x`, `y`, and `z`.

\[
T = \text{throttle} \cdot \sum_i T_{\max,i}
\qquad
\dot{m} = \text{throttle} \cdot \sum_i \mathrm{SFC}_i \, T_{\max,i}
\]

\[
\Delta F_x = T - D \qquad \Delta F_z = L - W \qquad P_s = \frac{(T-D)V}{W}
\]

Lift-to-weight, thrust-to-weight, and lift-to-drag are reported as dimensionless
ratios.

### Availability, not substitution

Every output is a `ScalarResult`:

- `status: 'available'` with the unrounded value and unit.
- `status: 'unavailable'` with the unit and a human-readable reason.

A real zero stays available. Missing thrust, an absent wing, an unrecorded
coefficient, or out-of-range altitude produces `unavailable`; no NaN or zero is
substituted for a missing physical value. Dependent results propagate the
reason of the input they could not obtain.

Analysis status is derived from the issue list:

| Status | Meaning |
|---|---|
| `ok` | No issues |
| `partial` | Warnings only |
| `invalid` | At least one error |

### Input validation

- Non-finite numbers are rejected everywhere.
- Mass must be finite and non-negative; a zero-mass component is a warning.
- Wing area, aspect ratio, lift slope, and maximum lift coefficient must be
  positive; Oswald efficiency must be in `(0, 1]`.
- Air density must be positive; airspeed must be finite and non-negative.
- Altitude must lie within the supported ISA troposphere (0–11,000 m).
- Throttle must be within `[0, 1]`.
- An unknown unit, a missing unit, or a unit of the wrong dimension blocks the
  dependent calculation with an explicit error.
- Duplicate instance IDs are errors, as are references to catalogue records
  that are not loaded.
- A missing wing is an error; a missing engine is a warning because the rest of
  the analysis remains meaningful.

No intermediate rounding is performed in the core. Presentation formatting
lives in `src/components/ui/display.ts`.

### Configuration resolution

`buildAircraftModel` resolves the stored configuration against the catalogue:

- Component masses are converted from their recorded unit to kilograms.
- The reference wing is the first installed wing. Extra wings contribute mass
  and position but only the first supplies aerodynamic coefficients; a warning
  states this.
- Engine thrust and specific fuel consumption are read per instance and summed.
- Every resolved catalogue value is recorded as a `ModelInput` with record ID,
  record version, and the property name.
- Turboprops publish shaft power but no thrust rating. Phase 04 does not invent
  a propeller model: the record produces a `shaft-power-not-modelled` warning
  and thrust remains unavailable.

### Calculation provenance

Each analysis carries eleven provenance entries: atmosphere, mass, weight,
centre of gravity, lift, drag, thrust, fuel flow, force balance, performance
ratios, and specific excess power. Each entry lists its label, equation, the
inputs used, and the IDs of the assumptions it depends on. Every available
scalar points at one of these entries through `provenanceId`.

The model declares six explicit assumptions:

1. Lift-curve slope is 2π per radian (thin-airfoil theory).
2. The zero-lift angle of attack is 0° (symmetric reference section).
3. Oswald span efficiency is 0.85.
4. Rated thrust scales linearly with throttle and is independent of speed and
   altitude.
5. Standard gravity is 9.80665 m/s².
6. Component masses are dry hardware masses and exclude fuel.

These are modelling assumptions, not measured data. The UI lists them under
**Calculation basis** so they are visible next to the results.

### Nominal condition

The workspace evaluates one explicitly stated condition:

| Parameter | Value |
|---|---|
| Airspeed | 75 m/s |
| Altitude | 0 m |
| Angle of attack | 4° |
| Throttle | 60% |

The condition is shown in the analysis dock with the status pill, so a number is
never presented without the condition that produced it.

### Simulation boundary

`runDeterministicSimulation(configuration, catalogue)` now builds the same
engineering model and evaluates it at each step. If lift, drag, thrust, weight,
mass, or net force is unavailable, the run stops as `failed` and reports
`DIAG-INPUT-01` with the contributing issues. The state machine itself is still
the Phase 03 prototype; Phase 05 replaces it.

## Tests

New suites, run by the Node 24 built-in test runner:

| Suite | Coverage |
|---|---|
| `tests/engineeringUnits.test.mts` | Spelling normalisation, exact length/mass/force/area/speed/power definitions, temperature offsets, angles, SFC, unknown units, dimension mismatch, non-finite values |
| `tests/engineeringAerodynamics.test.mts` | ISA sea level and tropopause, altitude rejection, known-value lift and drag, lift-curve clamping, induced-drag factor, invalid geometry, determinism |
| `tests/engineeringMass.test.mts` | Multi-body 3D centre of gravity, weight, single body, empty configuration, zero total mass, zero-mass components, negative and non-finite mass, invalid position, determinism, input immutability |
| `tests/engineeringPropulsion.test.mts` | Single and multiple engines, linear throttle, full and zero throttle, throttle bounds, no engine, missing thrust, missing SFC, negative rating, determinism |
| `tests/engineeringForceBalance.test.mts` | Net forces, ratios, specific excess power, zero weight, zero drag, unavailable-input propagation, invalid airspeed |
| `tests/engineeringAnalysis.test.mts` | Baseline analysis, hand-calculated lift/drag, force-balance values, provenance coverage, assumptions, zero airspeed, missing wing, missing engine, unloaded record, multiple wings, turboprop, invalid mass unit, altitude range, invalid condition, duplicate IDs, determinism, input immutability, no React/Three imports |
| `tests/simulationEngine.test.mts` | Baseline run completes, assumptions carried, empty configuration fails with `DIAG-INPUT-01`, diagnostics carry evidence, input immutability |

The full suite is **147 tests**, all passing (63 pre-existing + 84 new).

## Quality checks

```sh
cd static/hello-world
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 lint
corepack pnpm@10.18.0 test
corepack pnpm@10.18.0 build
```

All pass. The production build still emits the three.js chunk warning
(916.48 kB), which is expected for a single-bundle viewport.

## Browser verification

Headless Chromium against the production preview at 1600×1000:

- Baseline HUD: 2,970 kg, 36,422 N lift, 27,000 N thrust, CG x 0.11 m.
- Analysis dock: status "Inputs valid", condition line
  "75 m/s · 4° AoA · 60% throttle · 0 m", and 11 provenance entries.
- **Calculation basis** lists all eleven equations and six model assumptions.
- Adding a second wing changes the status to "Warnings" and shows the
  multiple-wing message; Reset returns the status to "Inputs valid".
- **Run flight test** completes with 120 samples and a diagnostics finding whose
  evidence is a real lift-to-weight ratio.
- Mobile viewport 430×932 has no horizontal overflow.
- 0 runtime exceptions, 0 console errors, 0 external requests.

Screenshots were captured during verification but are not committed.

## Deliberate limitations

- The atmosphere model stops at the tropopause. Above 11,000 m the result is an
  error, not an extrapolation.
- Thrust is static rated thrust scaled by throttle. It does not vary with speed,
  altitude, or installation losses.
- Shaft power is not converted into thrust; turboprops report unavailable thrust.
- The lift curve is linear and clamps at the record's maximum lift coefficient.
  It does not model post-stall behaviour, and clamping is reported as a warning.
- The reference area and coefficients come from the first installed wing.
- Fuel mass is not modelled, so weight does not decrease during a run.
- The simulation state machine remains the Phase 03 prototype and still uses
  fixed increments in its cruise and climb states.
- `forge lint` cannot complete in this offline environment (it fetches Atlassian
  endpoints). Forge-side verification remains pending, as in Phases 00–03.

## Phase boundary

Phase 04 stops at deterministic point analysis. It does not add a flight state
machine, trim solver, stability derivatives, mission profile, or AI
interpretation. Phase 05 replaces the prototype simulation with the validated
flight model that consumes this engine.
