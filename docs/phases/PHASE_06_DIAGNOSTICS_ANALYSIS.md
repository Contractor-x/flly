# Phase 06 — Diagnostics and Analysis

Status: **implemented; Forge network validation pending**

This document defines the diagnostic contract, the deterministic rules, the
thresholds they use, the versioned report schema, and the analysis surfaces.
It is written before the implementation. If a rule changes, this document
changes first.

## Objective

Turn Phase 04 engineering results and Phase 05 simulation results into
evidence-based explanations. Every finding must trace to a calculated number, a
validation rule, or a simulation event. No generative model participates.

## Diagnostic contract

The shared `Diagnostic` type is extended to carry the full contract:

| Field | Meaning |
|---|---|
| `code` | Stable identifier from the diagnostic registry |
| `severity` | `info`, `warning`, `error`, or `critical` |
| `category` | `input`, `configuration`, `performance`, or `simulation` |
| `source` | `engineering`, `configuration`, `simulation`, or `analysis` |
| `title` | Short human label |
| `primaryFinding` | The finding in one sentence |
| `rootCause` | Optional root cause, when it is distinct from the finding |
| `contributingFactors` | Factors that amplify the finding |
| `evidence` | Non-empty list of `{ parameter, value, unit }` |
| `explanation` | What the numbers mean and what the model does not claim |
| `assumptions` | Non-empty list of modelling assumptions behind the finding |
| `investigationSuggestions` | Non-empty list of concrete next checks |

Stable codes live in one registry. A diagnostic whose code is not in the
registry is a defect, and the test suite rejects it.

## Registry

| Code | Category | Source | Meaning |
|---|---|---|---|
| `DIAG-INPUT-01` | input | simulation | Required input unavailable; run aborted |
| `DIAG-TAKEOFF-01` | simulation | simulation | Runway length exceeded |
| `DIAG-TAKEOFF-02` | simulation | simulation | Lift available but climb capability below minimum |
| `DIAG-CLIMB-01` | simulation | simulation | Climb cannot be sustained |
| `DIAG-STALL-01` | simulation | simulation | Stall entered |
| `DIAG-STALL-02` | simulation | simulation | Ground impact while stalled |
| `DIAG-LANDING-01` | simulation | simulation | Touchdown sink above limit |
| `DIAG-TIME-01` | simulation | simulation | Time or step limit reached |
| `DIAG-CRUISE-01` | simulation | simulation | Cruise altitude cannot be held |
| `DIAG-ENV-01` | simulation | simulation | Atmosphere outside the supported range |
| `DIAG-FLIGHT-00` | simulation | simulation | Nominal flight completed |
| `DIAG-LIFT-01` | performance | engineering | Lift below weight at the nominal condition |
| `DIAG-LIFT-02` | performance | engineering | Lift margin below 10% of maximum lift |
| `DIAG-THRUST-01` | performance | engineering | Thrust below drag at the nominal condition |
| `DIAG-THRUST-02` | performance | engineering | Thrust-to-weight below 0.20 |
| `DIAG-DRAG-01` | performance | engineering | Lift-to-drag ratio below 8 |
| `DIAG-MASS-01` | configuration | engineering | One component carries more than 60% of total mass |
| `DIAG-CONFIG-01` | configuration | configuration | Compatibility error or warning |
| `DIAG-PERF-01` | performance | analysis | Takeoff used more than 70% of the runway |
| `DIAG-PERF-02` | performance | analysis | Touchdown sink above 80% of the limit |
| `DIAG-PERF-03` | performance | analysis | Achieved climb rate below the configured target |

## Deterministic rules

Rules read the engineering analysis at its stated condition, or the completed
simulation result. They never read wall-clock time, randomness, or UI state.

### Engineering rules

At the engineering analysis condition:

| Rule | Condition | Severity |
|---|---|---|
| Lift below weight | \(L < W\) | `error` |
| Low lift margin | \(L \ge W\) and \(C_{L,\mathrm{req}} > 0.90\,C_{L,\max}\) | `warning` |
| Thrust below drag | \(T < D\) | `error` |
| Low thrust-to-weight | \(T/W < 0.20\) | `warning` |
| Low lift-to-drag | \(L/D > 0\) and \(L/D < 8\) | `warning` |
| Mass concentration | \(\max_i m_i / \sum_i m_i > 0.60\) | `warning` |

`DIAG-LIFT-02` is suppressed when `DIAG-LIFT-01` already explains the lift
shortfall. The thresholds are illustrative design screens, not airworthiness
limits.

### Configuration rules

Every compatibility issue with severity `error` or `warning` becomes a
`DIAG-CONFIG-01` diagnostic. The diagnostic severity mirrors the compatibility
severity. Evidence records the affected part count, the configuration component
count, and the issue counts. Informational compatibility notes are shown in the
workspace but do not become diagnostics.

### Performance rules

From the simulation telemetry and the recorded controls:

| Rule | Condition | Severity |
|---|---|---|
| Takeoff distance | \(s_{\text{takeoff}} > 0.70\,s_{\text{runway}}\) | `warning` |
| Touchdown margin | \(\lvert v_{z,\text{td}} \rvert > 0.80\,v_{z,\max}\) | `warning` |
| Climb shortfall | \(v_{z,\max} < v_{z,\text{target}} - 0.5\ \mathrm{m/s}\) and climb occurred | `warning` |

Rules only fire when the relevant measurement exists. A run that never takes
off does not produce a touchdown warning.

The `0.5 m/s` climb tolerance absorbs the fixed-step sampling quantisation: the
telemetry maximum is a sampled peak, so an exact comparison would fire on runs
that are within one sample of the target. A negative `L/D` is not treated as poor
efficiency; negative lift is explained by the lift rules instead.

## Successful-run explanation

A completed run always produces an analysis report with a performance section:

- Metrics: duration, takeoff distance, runway fraction, maximum altitude,
  maximum airspeed, maximum climb rate, cruise time, touchdown sink, sink
  fraction of the limit, distance flown.
- Observations generated from those metrics (for example, takeoff distance as a
  share of the runway, climb rate against target, touchdown sink against the
  limit).
- Limitations: constant airborne airspeed, static thrust, no flare, no wind, no
  fuel burn, and the educational status of the model.

This satisfies the rule that successful runs must also explain performance and
limitations.

## Analysis report

Reports are plain JSON with an explicit schema version. Field order is fixed by
construction, so identical inputs serialise to identical text.

```ts
interface AnalysisReport {
  schemaVersion: 1;
  application: { name: 'FLLY Aerospace Platform'; version: 1 };
  kind: 'analysis-report';
  modelVersion: 'flly-analysis-1';
  generatedAt?: string;          // only when the caller supplies a timestamp
  configuration: { id; name; revision; componentCount };
  condition: FlightCondition;
  models: { engineering: string; flight?: string };
  engineering: { status; metrics; issueCount; assumptions };
  simulation?: {
    runId; status; finalState; durationSeconds;
    timestepSeconds; sampleIntervalSeconds;
    summary; telemetrySampleCount; telemetry; events; controls;
  };
  performance?: { metrics; observations; limitations };
  diagnostics: Diagnostic[];
  limitations: string[];
}
```

`buildAnalysisReport` is pure and does not read a clock. `generatedAt` is set
only when the caller passes one. `serializeAnalysisReport` produces stable JSON;
`parseAnalysisReport` validates the schema version and required structure and
rejects anything malformed.

Diagnostics are ordered deterministically: severity (`critical`, `error`,
`warning`, `info`), then code, then title.

## Telemetry visualisation

The analysis dock gains a Profile tab with a static SVG chart:

- Series: altitude, airspeed, vertical speed, and thrust.
- Series selection is local UI state and never changes the recorded data.
- State-change events are marked as vertical rules with accessible titles.
- Axis labels carry units; the chart has a text alternative describing the
  series range and sample count.
- No animation frame loop and no charting dependency are introduced.

The existing telemetry table remains available below the chart.

## Acceptance mapping

| Criterion | How it is met |
|---|---|
| Every diagnostic contains supporting evidence | The contract requires at least one evidence value; tests reject empty evidence |
| Identical results produce identical diagnostics | Rules are pure; diagnostics are sorted deterministically; tests compare two builds |
| Reports identify configuration and model version | Report carries configuration id, revision, engineering model, and flight model |
| Users can inspect why a result occurred | Root cause, contributing factors, evidence, assumptions, and suggestions are rendered |
| Warnings and failures are visually distinguishable | Severity badges, coloured rules, and counts |
| No unsupported validity claims | Explanations and limitations state the model is educational and not an airworthiness tool |


## Implementation report

The implementation follows the rules above and adds no generative component.

### Engine modules

- `src/engine/diagnostics/registry.ts` — 21 stable codes with category, source,
  title, and summary. `createDiagnostic` rejects unregistered codes.
- `src/engine/diagnostics/create.ts` — contract enforcement. A diagnostic
  without evidence, a finding, or an assumption cannot be constructed.
- `src/engine/diagnostics/severity.ts` — deterministic comparison and counts.
- `src/engine/diagnostics/engineering.ts` — lift, thrust, drag, mass, and
  engineering input rules at the nominal condition.
- `src/engine/diagnostics/configuration.ts` — adapter over the Phase 03
  compatibility report. Only errors and warnings become diagnostics.
- `src/engine/diagnostics/performance.ts` — performance metrics, observations,
  limitations, and the three post-run rules.
- `src/engine/diagnostics/report.ts` — versioned report assembly, diagnostic
  merge, and deduplication.
- `src/engine/diagnostics/serialize.ts` — stable JSON serialisation and
  structural validation on read.
- `src/engine/diagnosticsEngine.ts` — the public facade.

### Runtime evidence

- Baseline report: 1 informational simulation finding, 464 telemetry samples,
  engineering model `flly-engineering-1`, flight model `flly-flight-model-1`.
- Identical inputs produce byte-identical serialised reports; `generatedAt` is
  omitted unless a caller supplies it.
- Browser verification at 1600×1000 and 430×932: Profile chart renders 464
  points and 7 state-change rules, series switching works, the Report tab
  exports `flly-analysis-*.json` with schema version 1, and neither viewport
  overflows horizontally.
- No external requests, console errors, or uncaught exceptions during the
  verification run. The only external URL observed was a browser extension
  injected by the test profile.

### Known limitations

- The report embeds full telemetry, so the baseline export is approximately
  450 kB. A future schema version may separate telemetry into a sidecar.
- `forge lint` cannot complete without network access to Atlassian; Forge
  network validation remains pending.
- Severity thresholds are illustrative design screens, not certification
  limits, and the report says so in every relevant explanation.
