import { useState } from 'react';
import type { CalculationResult } from '../../engine/engineeringEngine';
import type { SimulationRunResult } from '../../engine/simulationEngine';
import { Badge } from '../ui/Badge';
import { Icon } from '../ui/Icon';
import { formatScalar, scalarTitle, scalarUnit } from '../ui/display.ts';
import { DiagnosticList } from '../analysis/DiagnosticList';
import { EventLog } from '../analysis/EventLog';

interface AnalysisDockProps {
  performance: CalculationResult;
  simulationResult: SimulationRunResult | null;
  canRun: boolean;
  onRun: () => void;
}

type AnalysisTab = 'overview' | 'telemetry' | 'diagnostics';

const tabs: Array<{ id: AnalysisTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'telemetry', label: 'Telemetry' },
  { id: 'diagnostics', label: 'Diagnostics' }
];

export function AnalysisDock({ performance, simulationResult, canRun, onRun }: AnalysisDockProps) {
  const [activeTab, setActiveTab] = useState<AnalysisTab>('overview');

  return (
    <section className="analysis" aria-labelledby="analysis-title">
      <div className="analysis__head">
        <h2 className="analysis__title" id="analysis-title">
          Flight analysis
        </h2>
        <div className="analysis__tabs" role="tablist" aria-label="Analysis views">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              className="analysis__tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="analysis__body">
        <Metrics performance={performance} />

        {!simulationResult ? (
          <div className="empty" style={{ marginTop: '14px' }}>
            <h3>No flight test yet</h3>
            <p>
              Run a deterministic, fixed-step simulation against this configuration to produce
              telemetry and evidence-based diagnostics.
            </p>
            <button
              type="button"
              className="button button--primary"
              onClick={onRun}
              disabled={!canRun}
            >
              <Icon name="play" size={14} />
              Run flight test
            </button>
          </div>
        ) : activeTab === 'overview' ? (
          <Overview result={simulationResult} />
        ) : activeTab === 'telemetry' ? (
          <Telemetry result={simulationResult} />
        ) : (
          <Diagnostics result={simulationResult} />
        )}
      </div>
    </section>
  );
}

function Metrics({ performance }: { performance: CalculationResult }) {
  const items = [
    { label: 'Total mass', value: performance.mass.totalMassKg },
    { label: 'Lift', value: performance.aerodynamics.liftN },
    { label: 'Drag', value: performance.aerodynamics.dragN },
    { label: 'Net force', value: performance.forceBalance.netLongitudinalForceN }
  ];

  const statusLabel =
    performance.status === 'ok'
      ? 'Inputs valid'
      : performance.status === 'partial'
        ? 'Warnings'
        : 'Blocking issues';

  const { condition } = performance;

  return (
    <>
      <div className="metrics">
        {items.map((item) => (
          <div className="metric" key={item.label}>
            <span className="metric__label">{item.label}</span>
            <span className="metric__value" title={scalarTitle(item.value)}>
              {formatScalar(item.value)}
              <span className="metric__unit">{scalarUnit(item.value)}</span>
            </span>
          </div>
        ))}
      </div>

      <p className="analysis__condition">
        <span className="analysis__status" data-status={performance.status}>
          {statusLabel}
        </span>
        Nominal condition · {condition.airspeedMs} m/s · {condition.angleOfAttackDeg}° AoA ·{' '}
        {Math.round(condition.throttle * 100)}% throttle · {condition.altitudeM} m
      </p>

      {performance.issues.length > 0 ? (
        <p className="analysis__note">
          {performance.issues[0].message}
          {performance.issues.length > 1
            ? ` (+${performance.issues.length - 1} more ${
                performance.issues.length - 1 === 1 ? 'issue' : 'issues'
              })`
            : ''}
        </p>
      ) : null}

      <details className="basis">
        <summary>Calculation basis</summary>
        <p className="basis__intro">
          Unrounded values from the deterministic engineering core. Equations, inputs, and
          assumptions are listed so every number can be traced.
        </p>
        <ul className="basis__list">
          {performance.provenance.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.label}</strong>
              <code>{entry.equation}</code>
            </li>
          ))}
        </ul>
        <p className="basis__intro">Model assumptions</p>
        <ul className="basis__list">
          {performance.assumptions.map((assumption) => (
            <li key={assumption.id}>
              <strong>{assumption.statement}</strong>
              <span>{assumption.basis}</span>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}

function Overview({ result }: { result: SimulationRunResult }) {
  const { summary } = result;
  const statusTone =
    result.status === 'completed'
      ? 'good'
      : result.status === 'failed'
        ? 'danger'
        : 'quiet';

  const stats = [
    {
      label: 'Model',
      value: result.modelVersion,
      title: 'Flight model version recorded with every run'
    },
    {
      label: 'Timestep',
      value: `${result.timestepSeconds.toFixed(1)} s`,
      title: 'Fixed integration timestep; independent of frame rate'
    },
    {
      label: 'Duration',
      value: `${result.durationSeconds.toFixed(1)} s`
    },
    {
      label: 'Takeoff run',
      value:
        summary.takeoffDistanceM !== undefined
          ? `${summary.takeoffDistanceM.toFixed(0)} m`
          : '—'
    },
    {
      label: 'Ground roll',
      value:
        summary.groundRollSeconds !== undefined
          ? `${summary.groundRollSeconds.toFixed(1)} s`
          : '—'
    },
    { label: 'Max altitude', value: `${summary.maxAltitudeM.toFixed(0)} m` },
    { label: 'Max airspeed', value: `${summary.maxAirspeedMs.toFixed(1)} m/s` },
    { label: 'Cruise time', value: `${summary.cruiseSeconds.toFixed(1)} s` },
    {
      label: 'Touchdown sink',
      value:
        summary.touchdownSinkRateMs !== undefined
          ? `${summary.touchdownSinkRateMs.toFixed(2)} m/s`
          : '—'
    },
    {
      label: 'Distance flown',
      value: `${(summary.totalDistanceM / 1000).toFixed(2)} km`
    },
    { label: 'Stall events', value: String(summary.stallEvents) },
    { label: 'Telemetry', value: `${result.telemetry.length} samples` }
  ];

  return (
    <>
      <div className="analysis__summary">
        <span>
          Run <strong>{result.runId}</strong>
        </span>
        <span>
          Revision <strong>{result.configurationRevision}</strong>
        </span>
        <span>
          Final state <strong>{result.finalState}</strong>
        </span>
        <span>
          Events <strong>{result.events.length}</strong>
        </span>
        <Badge tone={statusTone}>{result.status}</Badge>
      </div>

      <div className="sim-grid">
        {stats.map((stat) => (
          <div className="sim-stat" key={stat.label} title={stat.title}>
            <span className="sim-stat__label">{stat.label}</span>
            <span className="sim-stat__value">{stat.value}</span>
          </div>
        ))}
      </div>

      <div className="sim-section">
        <h3 className="sim-section__title">
          Simulation events <span>{result.events.length}</span>
        </h3>
        <EventLog events={result.events} />
      </div>

      <p className="analysis__note">
        Model assumptions: {result.assumptions.join(' · ')}. This is a simplified point-mass model,
        not a validated six-degree-of-freedom flight simulator.
      </p>
    </>
  );
}

function Telemetry({ result }: { result: SimulationRunResult }) {
  if (result.telemetry.length === 0) {
    return (
      <div className="empty" style={{ marginTop: '14px' }}>
        <p>This run recorded no telemetry samples.</p>
      </div>
    );
  }

  return (
    <div className="telemetry-wrap" style={{ marginTop: '14px' }}>
      <table className="telemetry">
        <thead>
          <tr>
            <th scope="col">Time (s)</th>
            <th scope="col">Airspeed (m/s)</th>
            <th scope="col">Altitude (m)</th>
            <th scope="col">Vertical speed (m/s)</th>
            <th scope="col">AoA (°)</th>
            <th scope="col">Pitch (°)</th>
            <th scope="col">Lift (N)</th>
            <th scope="col">Drag (N)</th>
            <th scope="col">Thrust (N)</th>
            <th scope="col">State</th>
          </tr>
        </thead>
        <tbody>
          {result.telemetry.map((sample, index) => (
            <tr key={`${sample.time.value}-${index}`}>
              <td>{sample.time.value.toFixed(1)}</td>
              <td>{sample.airspeed.value.toFixed(1)}</td>
              <td>{sample.altitude.value.toFixed(0)}</td>
              <td>{sample.verticalVelocity.value.toFixed(1)}</td>
              <td>{sample.angleOfAttack.value.toFixed(1)}</td>
              <td>{sample.pitchAttitude.value.toFixed(1)}</td>
              <td>{Math.round(sample.lift.value).toLocaleString()}</td>
              <td>{Math.round(sample.drag.value).toLocaleString()}</td>
              <td>{Math.round(sample.thrust.value).toLocaleString()}</td>
              <td>{sample.state}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Diagnostics({ result }: { result: SimulationRunResult }) {
  return (
    <div style={{ marginTop: '14px' }}>
      <DiagnosticList diagnostics={result.diagnostics} />
    </div>
  );
}
