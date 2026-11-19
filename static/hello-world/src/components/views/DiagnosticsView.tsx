import type { SimulationRunResult } from '../../engine/simulationEngine';
import type { AnalysisReport } from '../../engine/diagnosticsEngine';
import { Badge } from '../ui/Badge';
import { Icon } from '../ui/Icon';
import { DiagnosticList } from '../analysis/DiagnosticList';
import { AiInterpretationPanel } from '../analysis/AiInterpretationPanel';
import type { AiTransport } from '../../ai/transport.ts';
import { EventLog } from '../analysis/EventLog';

interface DiagnosticsViewProps {
  simulationResult: SimulationRunResult | null;
  report: AnalysisReport;
  canRun: boolean;
  onRun: () => void;
  onExportReport: () => void;
  aiTransport?: AiTransport;
}

export function DiagnosticsView({
  simulationResult,
  report,
  canRun,
  onRun,
  onExportReport,
  aiTransport
}: DiagnosticsViewProps) {
  const counts = report.diagnostics.reduce<Record<string, number>>((tally, diagnostic) => {
    tally[diagnostic.severity] = (tally[diagnostic.severity] ?? 0) + 1;
    return tally;
  }, {});

  return (
    <section className="view-sheet" aria-labelledby="diagnostics-view-title">
      <p className="view-sheet__kicker">Diagnostics</p>
      <h1 className="view-sheet__title" id="diagnostics-view-title">
        Every result should explain itself.
      </h1>
      <p className="view-sheet__lede">
        Findings trace back to calculation outputs, state transitions, and the numerical evidence
        that produced them. Engineering and assembly findings appear before a run; the simulator
        adds event and performance findings afterwards.
      </p>

      <div className="analysis__summary">
        <span>
          Configuration <strong>{report.configuration.id}</strong>
        </span>
        <span>
          Revision <strong>{report.configuration.revision}</strong>
        </span>
        <span>
          Engineering <strong>{report.models.engineering}</strong>
        </span>
        {report.models.flight ? (
          <span>
            Flight <strong>{report.models.flight}</strong>
          </span>
        ) : null}
        <span>
          Findings <strong>{report.diagnostics.length}</strong>
        </span>
        <span>
          Schema <strong>v{report.schemaVersion}</strong>
        </span>
        <Badge tone="caution">Simplified model</Badge>
      </div>

      <div className="severity-strip" aria-label="Findings by severity">
        {(['critical', 'error', 'warning', 'info'] as const).map((severity) => (
          <span className="severity-chip" data-severity={severity} key={severity}>
            <strong>{counts[severity] ?? 0}</strong> {severity}
          </span>
        ))}
        <button type="button" className="button button--quiet" onClick={onExportReport}>
          <Icon name="download" size={14} />
          Export report
        </button>
      </div>

      <div className="sim-section">
        <h2 className="sim-section__title">
          Findings <span>{report.diagnostics.length}</span>
        </h2>
        <DiagnosticList
          diagnostics={report.diagnostics}
          emptyMessage="No diagnostics fired for this configuration and condition. This is a clean screen, not an airworthiness finding."
        />
      </div>

      <AiInterpretationPanel report={report} transport={aiTransport} />

      {report.performance && report.performance.observations.length > 0 ? (
        <div className="sim-section">
          <h2 className="sim-section__title">Performance observations</h2>
          <ul className="report__list">
            {report.performance.observations.map((observation) => (
              <li key={observation}>{observation}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {simulationResult ? (
        <div className="sim-section">
          <h2 className="sim-section__title">
            Simulation events <span>{simulationResult.events.length}</span>
          </h2>
          <EventLog events={simulationResult.events} />
        </div>
      ) : (
        <div className="empty" style={{ marginTop: '20px' }}>
          <h3>No flight test yet</h3>
          <p>
            Run a flight test to add telemetry, state transitions, and performance findings to the
            engineering screen above.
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
      )}

      <div className="sim-section">
        <h2 className="sim-section__title">Limitations</h2>
        <ul className="report__list report__list--limits">
          {report.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </div>

      {simulationResult ? (
        <p className="analysis__note">
          Model assumptions: {simulationResult.assumptions.join(' · ')}. Diagnostics describe this
          simulation only; they are not airworthiness findings.
        </p>
      ) : null}
    </section>
  );
}
