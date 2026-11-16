# Phase 05 — Flight Simulation

Status: **implemented**. The model specification below was written before the
simulator; the implementation report at the end records the baseline run, the
verification results, and every deviation from the original specification.

This document is written before the simulator is implemented. It defines the
mathematical model, state machine, integration method, environment, bounds, and
known limitations. The implementation must match this document; if a rule
changes, this document changes first.

## Objective

Run the Phase 04 engineering model forward in time with a deterministic,
fixed-step point-mass simulation, record typed telemetry and events, and detect
failures without claiming flight-simulator fidelity.

## Model identity

| Item | Value |
|---|---|
| Model version | `flly-flight-model-1` |
| Integration | Semi-implicit Euler |
| Timestep | 0.1 s (fixed) |
| Telemetry interval | 0.5 s, plus every state change |
| Maximum simulated time | 300 s |
| Maximum steps | 3,001 (300 s ÷ 0.1 s, plus a terminal check) |
| Maximum telemetry samples | 1,200 |
| Maximum events | 200 |
| Atmosphere | ISA troposphere (Phase 04) |
| Gravity | 9.80665 m/s² |

Time never advances by wall-clock time or animation frame rate. All randomness
is absent: the model has no stochastic inputs.

## Coordinate system and state

The simulation is longitudinal. The body-frame axes match the workspace:
`x` forward, `y` up, `z` right.

State variables:

| Symbol | Meaning | Unit |
|---|---|---|
| `t` | Simulated time | s |
| `V` | True airspeed | m/s |
| `h` | Altitude above the runway | m |
| `γ` | Flight-path angle | rad |
| `s` | Distance travelled over the ground | m |
| `state` | Flight state | — |
| `cruiseElapsed` | Time spent in cruise | s |

Pitch attitude is reported as `θ = γ + α`, the sum of flight-path angle and
angle of attack. This is a definition for telemetry, not a separate rigid-body
degree of freedom.

## Environment

- International Standard Atmosphere from Phase 04, evaluated at the current
  altitude. Above 11,000 m the atmosphere is unavailable and the run fails.
- Standard gravity, constant.
- No wind by default. A single explicit airspeed perturbation may be supplied
  as a scenario input (see Controls); it is a test scenario, not a weather model.
- Dry, level runway with no rolling resistance or braking.
- No ground effect, no compressibility correction, no fuel burn. Mass and
  weight remain constant for the whole run.

## Forces

The Phase 04 engine supplies lift, drag, thrust, weight, and mass at the current
condition:

\[
q = \tfrac{1}{2}\rho V^2 \qquad L = q S C_L \qquad
D = q S \left(C_{D0} + \frac{C_L^2}{\pi A e}\right)
\]

\[
T = \delta \sum_i T_{\max,i} \qquad W = m g
\]

The lift curve is linear, \(C_L = a(\alpha - \alpha_0)\), clamped at the wing's
maximum lift coefficient. Thrust is static rated thrust scaled by throttle.

Derived quantities:

\[
V_{\text{stall}} = \sqrt{\frac{2W}{\rho S C_{L,\max}}}
\qquad
C_{L,\text{req}} = \frac{W}{qS}
\]

\[
P_s = \frac{(T-D)V}{W} \qquad \text{(specific excess power, m/s)}
\]

## Controls

Controls are deterministic functions of state and phase, not pilot input from
the UI.

| Phase | Throttle | Angle of attack |
|---|---|---|
| `preflight` | 0 | 0° |
| `accelerating` | 1.0 | 0° |
| `takeoff` | 1.0 | rotation AoA (10°) |
| `climbing` | solved for target climb rate | 6° |
| `cruising` | solved for zero vertical speed | trimmed so \(L = W\) |
| `descending` | solved for target sink rate | trimmed so \(L = W\) |
| `stalled` | idle (0) | 18° post-stall |

The default control values are:

| Option | Default |
|---|---|
| Preflight hold | 2.0 s |
| Runway length | 2,500 m |
| Rotation speed factor \(k_r\) | 1.15 |
| Rotation angle of attack | 10° |
| Climb angle of attack | 6° |
| Cruise altitude | 500 m |
| Cruise duration | 30 s |
| Target climb rate | 12 m/s |
| Minimum climb rate | 1 m/s |
| Target descent sink rate | 4 m/s |
| Maximum touchdown sink rate | 5 m/s |

These are illustrative values for the baseline aircraft, not a real type.

The airborne autothrottle solves the along-path balance for a target vertical
speed \(v_z\):

\[
T_{\text{req}} = D + \frac{W v_z}{V}
\qquad
\delta = \operatorname{clamp}\left(\frac{T_{\text{req}}}{\sum T_{\max}}, 0, 1\right)
\]

The achieved vertical speed is then the specific excess power at the clamped
throttle, limited to the target:

\[
v_z = \min\left(v_{z,\text{target}}, \max\left(P_s, -V\right)\right)
\]

For descent, a negative target is used and the achieved sink rate is whichever
is shallower between the target and the idle-thrust rate. The autothrottle is a
control law, not a validated engine controller.

Trimmed angle of attack inverts the linear lift curve:

\[
C_{L,\text{req}} = \frac{W}{qS}
\qquad
\alpha = \alpha_0 + \frac{C_{L,\text{req}}}{a}
\]

If \(C_{L,\text{req}} > C_{L,\max}\), the wing cannot support the aircraft and
the state becomes `stalled` rather than the model inventing more lift.

## Ground roll

On the ground, lift does not reduce weight and rolling resistance is zero:

\[
\frac{dV}{dt} = \frac{T-D}{m}
\qquad
\frac{ds}{dt} = V
\]

with \(h = 0\) and \(v_z = 0\). The semi-implicit update is:

\[
V_{n+1} = V_n + \frac{T_n - D_n}{m}\Delta t
\qquad
s_{n+1} = s_n + V_{n+1}\Delta t
\]

Semi-implicit Euler is used so the distance update uses the already-updated
speed. It is first-order accurate and deterministic; it is not a high-order
integrator.

## Rotation and liftoff

Rotation speed:

\[
V_{\text{rotate}} = k_r V_{\text{stall}}, \qquad k_r = 1.15
\]

Liftoff requires **all** of the following:

1. \(V \ge V_{\text{rotate}}\).
2. \(L \ge W\) at the rotation angle of attack.
3. \(P_s \ge v_{z,\min}\) at full throttle, with \(v_{z,\min} = 1.0\) m/s.
4. Ground distance at liftoff does not exceed the runway length.

Condition 2 alone is deliberately insufficient. An aircraft that can generate
lift but cannot climb does not take off in this model.

## Airborne motion

In `climbing`, `cruising`, and `descending`, airspeed is held constant
(quasi-steady flight path). Altitude evolves from the achieved vertical speed:

\[
h_{n+1} = h_n + v_z \Delta t
\qquad
s_{n+1} = s_n + V \cos\gamma \, \Delta t
\]

with \(\sin\gamma = v_z / V\) and \(\gamma\) limited to ±30°.

Holding airspeed constant is an explicit simplification. The Phase 04 nominal
analysis condition (75 m/s) is not a simulation target; the simulation flies at
the speed reached at liftoff unless a scenario perturbation changes it.

## Stall and recovery

Stall entry is checked in every airborne state:

\[
V < 1.02\,V_{\text{stall}}
\quad\text{or}\quad
C_{L,\text{req}} > 0.98\,C_{L,\max}
\]

On entry the state becomes `stalled`, the angle of attack is set to 18° (above
the linear range, so the engine clamps lift at \(C_{L,\max}\)) and thrust is
set to idle. While stalled:

\[
v_z = P_s \quad (\text{normally negative})
\qquad
\frac{dV}{dt} = -g\sin\gamma
\]

so altitude is traded for airspeed. Recovery requires:

\[
V \ge 1.1\,V_{\text{stall}}
\]

and returns the aircraft to `descending`. If the altitude reaches zero before
recovery, the run fails.

A nominal run does not command a stall. Stall behaviour is exercised by an
explicit, deterministic airspeed perturbation supplied through the simulation
options.

## State machine

Legal transitions and their mathematical conditions:

| From | To | Condition |
|---|---|---|
| `idle` | `preflight` | Run accepted: engineering inputs available |
| `preflight` | `accelerating` | \(t \ge 2.0\) s |
| `accelerating` | `takeoff` | \(V \ge V_{\text{rotate}}\) |
| `accelerating` | `failed` | \(s >\) runway length |
| `takeoff` | `climbing` | Liftoff conditions 1–4 above |
| `takeoff` | `failed` | \(s >\) runway length |
| `takeoff` | `failed` | \(V \ge V_{\text{rotate}}\) and \(P_s < v_{z,\min}\) |
| `climbing` | `cruising` | \(h \ge h_{\text{cruise}}\) |
| `climbing` | `failed` | achieved \(v_z < v_{z,\min}\) |
| `climbing` | `stalled` | Stall condition |
| `cruising` | `descending` | Cruise elapsed \(\ge 30\) s |
| `cruising` | `descending` | Required throttle \(> 1\): altitude cannot be held |
| `cruising` | `stalled` | Stall condition |
| `descending` | `completed` | \(h \le 0\) and touchdown sink \(\le 5\) m/s |
| `descending` | `failed` | \(h \le 0\) and touchdown sink \(> 5\) m/s |
| `descending` | `stalled` | Stall condition |
| `stalled` | `descending` | \(V \ge 1.1 V_{\text{stall}}\) and \(h > 0\) |
| `stalled` | `failed` | \(h \le 0\) |
| Any running state | `failed` | \(t >\) maximum time |

`completed` and `failed` are terminal flight states. An aborted run never leaves
`idle`: its final state is `idle` and its status is `aborted`. `idle` is
otherwise only the initial state of the record; the first transition happens
before the first integration step.

## Failure detection

| Condition | Result | Diagnostic |
|---|---|---|
| Required engineering input unavailable | `aborted`, final state `idle` | `DIAG-INPUT-01` |
| Ground distance exceeds runway | `failed` | `DIAG-TAKEOFF-01` |
| Lift available but climb capability below minimum | `failed` | `DIAG-TAKEOFF-02` |
| Climb cannot be sustained | `failed` | `DIAG-CLIMB-01` |
| Stall entered | event, state `stalled` | `DIAG-STALL-01` (warning) |
| Ground impact while stalled | `failed` | `DIAG-STALL-02` |
| Touchdown sink above limit | `failed` | `DIAG-LANDING-01` |
| Time limit reached | `failed` | `DIAG-TIME-01` |
| Atmosphere outside the supported ISA range | `failed` | `DIAG-ENV-01` |
| Cruise altitude cannot be held | event, state `descending` | `DIAG-CRUISE-01` (warning) |
| Nominal touchdown | `completed` | `DIAG-FLIGHT-00` (info) |

Diagnostics carry the numeric evidence that produced them. No diagnostic is
generated from prose alone.

## Telemetry

Each sample records, with units:

| Field | Unit |
|---|---|
| time | s |
| airspeed | m/s |
| altitude | m |
| vertical velocity | m/s |
| angle of attack | ° |
| pitch attitude | ° |
| lift | N |
| drag | N |
| thrust | N |
| weight | N |
| state | — |

Samples are recorded at `t = 0`, every 0.5 s, and whenever the state changes.
The telemetry cap bounds memory. The result also records the model version and
timestep so a saved run can be interpreted later.

## Events

Events are typed records:

```ts
{
  atSeconds: number;
  kind: 'state-change' | 'milestone' | 'warning' | 'failure';
  from?: FlightState;
  to?: FlightState;
  code: string;
  message: string;
}
```

State changes, liftoff, touchdown, stall entry, stall recovery, cruise start,
descent start, and every failure produce an event. Events are not inferred from
telemetry after the fact; the simulator emits them at the transition.

## Bounds

- The run is synchronous and finishes in a bounded number of steps.
- No wall-clock, frame-rate, DOM, React, or Three.js input influences physics.
- Telemetry and event arrays have hard caps.
- There is no unbounded recursion or dynamic allocation proportional to elapsed
  wall time.

## Explicit assumptions

1. Point-mass longitudinal model with three translational degrees of freedom
   reduced to along-path motion and altitude.
2. Quasi-steady airborne flight path: airspeed constant in climb, cruise, and
   descent.
3. Static thrust, independent of speed and altitude.
4. Dry mass only; no fuel burn, so weight is constant.
5. No wind, gusts, or turbulence in the nominal run.
6. No ground effect, rolling resistance, braking, or runway slope.
7. Autothrottle and trim laws are control definitions, not validated aircraft
   systems.
8. Takeoff requires speed, lift, and climb capability; lift alone is not used.
9. Fixed 0.1 s timestep with semi-implicit Euler.
10. Not a six-degree-of-freedom simulator; no stability derivatives, trim
    solver, structural model, or pilot model.

## Limitations

- Airspeed does not evolve from thrust and drag in airborne phases; it changes
  only through a scenario perturbation or stall recovery.
- Thrust does not lapse with altitude or speed, so climb performance is
  optimistic.
- Descent is autothrottle-driven rather than an energy-management profile.
- There is no flare, so the touchdown sink rate is the steady descent rate.
- The stall model is a lift-limit switch with a simple dive recovery, not a
  post-stall aerodynamic model.
- The simulation is educational. It is not suitable for airworthiness,
  certification, or operational planning.

## Acceptance mapping

| Criterion | How it is met |
|---|---|
| Identical inputs produce identical telemetry | No clocks or randomness; deterministic run ID; tests compare full results |
| State transitions follow documented rules | Transition functions are pure and tested; the table above is the specification |
| Invalid configurations cannot silently enter | Inputs are validated before the first step; failure returns `aborted` with diagnostics |
| Telemetry contains units and model version | Every numeric field is a `Quantity`; the result carries `modelVersion` |
| Simulation runs independently of the viewport | Engine code imports no React or Three.js; tests inspect the imports |
| Visualization does not influence outcomes | Physics reads only configuration, catalogue, options, and engineering model |
| Execution and memory are bounded | Fixed timestep, maximum steps, sample cap, event cap |

## Implementation report

### Modules

| Module | Responsibility |
|---|---|
| `src/engine/simulation/types.ts` | Model identity, options, events, summary, result |
| `src/engine/simulation/config.ts` | Default controls and option validation |
| `src/engine/simulation/controls.ts` | Autothrottle, trim, stall-speed, and flight-path helpers |
| `src/engine/simulation/transitions.ts` | Pure stall, liftoff, landing, and recovery predicates |
| `src/engine/simulation/telemetry.ts` | Unit-bearing telemetry sample construction |
| `src/engine/simulation/simulate.ts` | Fixed-step state machine and force loop |
| `src/engine/simulation/index.ts` | Module surface |
| `src/engine/simulationEngine.ts` | Thin facade preserving the workspace import |

The simulator consumes the Phase 04 engineering core for every force. It does
not import React or Three.js, and it reads no clock, animation frame, or random
source. A test inspects the module sources for those dependencies.

### Baseline run

The illustrative baseline configuration produces, deterministically:

| Measurement | Value |
|---|---|
| Status / final state | `completed` / `completed` |
| Simulated duration | 229.4 s |
| Telemetry samples | 464 |
| Events | 11 |
| Rotation | 4.7 s at 40.8 m/s |
| Liftoff | 4.9 s at 43.6 m/s after 65.8 m |
| Cruise | 500 m for 30.0 s |
| Touchdown sink | 3.24 m/s |
| Total distance | 8.47 km |
| Diagnostics | `DIAG-FLIGHT-00` (info) |

Two consecutive runs are deep-equal, including the run ID
`sim:flly-alpha-1:r1:dt100`.

### Failure-scenario results

| Scenario | Outcome |
|---|---|
| `minClimbRateMs = 100` | `DIAG-TAKEOFF-02` at 4.9 s; lift exceeded weight, altitude stayed 0 |
| `runwayLengthM = 10` | `DIAG-TAKEOFF-01` at 3.2 s / 11.8 m |
| `maxDurationSeconds = 10` | `DIAG-TIME-01` at 10.1 s |
| `maxTouchdownSinkRateMs = 2` | `DIAG-LANDING-01` at 3.24 m/s touchdown sink |
| Airspeed loss of 25 m/s at 60 s | Stall entered, `DIAG-STALL-01` warning, recovery above 1.1 V_stall, run completed |
| `maxTelemetrySamples = 5`, `maxEvents = 3` | Caps honoured; run still completed |
| Empty component list | `aborted`, final state `idle`, no telemetry, `DIAG-INPUT-01` |

### Verification

| Check | Result |
|---|---|
| `typecheck` | Pass |
| `lint` | Pass |
| Tests | 160 pass (13 new model tests; facade tests updated for the typed result) |
| Build | Pass; Three.js chunk warning unchanged |
| Desktop 1600×1000 | Overview, telemetry, and diagnostics render; 10 telemetry columns; 11 events |
| Mobile 430×932 | No horizontal page overflow; event log stacks; telemetry scrolls |
| Browser exceptions / console errors | None |
| External requests | None from the app |

`forge lint` remains blocked by the offline environment.

### Deviations from the pre-implementation specification

Each deviation was reconciled in the specification above before this report:

1. **Stall entry** sets 18° angle of attack and idle thrust, not 0° and full
   thrust. Idle thrust makes recovery a genuine altitude-for-airspeed trade
   instead of a powered escape.
2. **Cruise altitude** defaults to 500 m, giving the deterministic baseline a
   70 s margin under the 300 s bound.
3. **Aborted runs** report final state `idle`, because they never take an
   integration step. Their status remains `aborted`.
4. **Step bound** is 3,001 steps (300 s ÷ 0.1 s plus a terminal check) rather
   than exactly 3,000.
5. **Trim failure** during descent fails with `DIAG-INPUT-01`; it never falls
   back to an invented 0° angle of attack.
6. **Atmosphere loss** has its own `DIAG-ENV-01` failure row.

### Known limitations

The limitations listed above still apply. In particular, airborne airspeed does
not evolve from thrust and drag, thrust does not lapse with altitude, there is no
flare, and the stall model is a lift-limit switch. The result is an educational
deterministic model, not a certified flight simulator.
