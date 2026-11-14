import { useState } from 'react';
import type { CalculationResult } from '../../engine/engineeringEngine';
import type { SimulationRunResult } from '../../engine/simulationEngine';
import { Badge, SeverityBadge } from '../ui/Badge';
import { Icon } from '../ui/Icon';

interface AnalysisDockProps {
  performance: CalculationResult;
  simulationResult: SimulationRunResult | null;
  onRun: () => void;
}

type AnalysisTab = 'overview' | 'telemetry' | 'diagnostics';

const tabs: Array<{ id: AnalysisTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'telemetry', label: 'Telemetry' },
  { id: 'diagnostics', label: 'Diagnostics' }
];

export function AnalysisDock({ performance, simulationResult, onRun }: AnalysisDockProps) {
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
            <button type="button" className="button button--primary" onClick={onRun}>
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
    { label: 'Total mass', value: performance.totalMass.value, unit: performance.totalMass.unit },
    { label: 'Lift', value: performance.lift.value, unit: performance.lift.unit },
    { label: 'Drag', value: performance.drag.value, unit: performance.drag.unit },
    { label: 'Net force', value: performance.netForce.value, unit: performance.netForce.unit }
  ];

  return (
    <div className="metrics">
      {items.map((item) => (
        <div className="metric" key={item.label}>
          <span className="metric__label">{item.label}</span>
          <span className="metric__value">
            {Math.round(item.value).toLocaleString()}
            <span className="metric__unit">{item.unit}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function Overview({ result }: { result: SimulationRunResult }) {
  return (
    <>
      <div className="analysis__summary">
        <span>
          Final state <strong>{result.finalState}</strong>
        </span>
        <span>
          Duration <strong>{result.durationSeconds.toFixed(1)} s</strong>
        </span>
        <span>
          Samples <strong>{result.telemetry.length}</strong>
        </span>
        <Badge tone={result.status === 'completed' ? 'good' : 'caution'}>{result.status}</Badge>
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
            <th scope="col">Lift (N)</th>
            <th scope="col">Drag (N)</th>
            <th scope="col">State</th>
          </tr>
        </thead>
        <tbody>
          {result.telemetry.map((sample, index) => (
            <tr key={`${sample.time.value}-${index}`}>
              <td>{sample.time.value}</td>
              <td>{sample.airspeed.value}</td>
              <td>{sample.altitude.value}</td>
              <td>{Math.round(sample.lift.value).toLocaleString()}</td>
              <td>{Math.round(sample.drag.value).toLocaleString()}</td>
              <td>{sample.state}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Diagnostics({ result }: { result: SimulationRunResult }) {
  if (result.diagnostics.length === 0) {
    return (
      <div className="empty" style={{ marginTop: '14px' }}>
        <p>No diagnostics were produced for this run.</p>
      </div>
    );
  }

  return (
    <div className="diag-list" style={{ marginTop: '14px' }}>
      {result.diagnostics.map((diagnostic) => (
        <article
          className="diag"
          key={diagnostic.code}
          data-severity={diagnostic.severity}
        >
          <div className="diag__head">
            <SeverityBadge severity={diagnostic.severity} />
            <Badge tone="quiet">{diagnostic.code}</Badge>
            <h3 className="diag__title">{diagnostic.title}</h3>
          </div>
          <p className="diag__text">{diagnostic.primaryFinding}</p>
          <p className="diag__text">{diagnostic.explanation}</p>
          <div className="diag__evidence">
            {diagnostic.evidence.map((item) => (
              <span key={`${diagnostic.code}-${item.parameter}`}>
                {item.parameter}: <strong>{item.value}</strong> {item.unit}
              </span>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}
