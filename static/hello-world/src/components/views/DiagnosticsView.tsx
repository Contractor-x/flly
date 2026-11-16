import type { SimulationRunResult } from '../../engine/simulationEngine';
import { Badge } from '../ui/Badge';
import { Icon } from '../ui/Icon';
import { DiagnosticList } from '../analysis/DiagnosticList';
import { EventLog } from '../analysis/EventLog';

interface DiagnosticsViewProps {
  simulationResult: SimulationRunResult | null;
  canRun: boolean;
  onRun: () => void;
}

export function DiagnosticsView({ simulationResult, canRun, onRun }: DiagnosticsViewProps) {
  return (
    <section className="view-sheet" aria-labelledby="diagnostics-view-title">
      <p className="view-sheet__kicker">Diagnostics</p>
      <h1 className="view-sheet__title" id="diagnostics-view-title">
        Every result should explain itself.
      </h1>
      <p className="view-sheet__lede">
        Findings trace back to calculation outputs, state transitions, and the numerical evidence
        that produced them. Nothing here is generated prose detached from the model.
      </p>

      {simulationResult ? (
        <>
          <div className="analysis__summary">
            <span>
              Run <strong>{simulationResult.runId}</strong>
            </span>
            <span>
              Model <strong>{simulationResult.modelVersion}</strong>
            </span>
            <span>
              Δt <strong>{simulationResult.timestepSeconds.toFixed(1)} s</strong>
            </span>
            <span>
              Final state <strong>{simulationResult.finalState}</strong>
            </span>
            <span>
              Events <strong>{simulationResult.events.length}</strong>
            </span>
            <span>
              Findings <strong>{simulationResult.diagnostics.length}</strong>
            </span>
            <Badge tone="caution">Simplified model</Badge>
          </div>

          <div className="sim-section">
            <h2 className="sim-section__title">
              Simulation events <span>{simulationResult.events.length}</span>
            </h2>
            <EventLog events={simulationResult.events} />
          </div>

          <div className="sim-section">
            <h2 className="sim-section__title">
              Findings <span>{simulationResult.diagnostics.length}</span>
            </h2>
            <DiagnosticList diagnostics={simulationResult.diagnostics} />
          </div>

          <p className="analysis__note">
            Model assumptions: {simulationResult.assumptions.join(' · ')}. Diagnostics describe
            this simulation only; they are not airworthiness findings.
          </p>
        </>
      ) : (
        <div className="empty" style={{ marginTop: '20px' }}>
          <h3>No evidence yet</h3>
          <p>
            Run a flight test to generate diagnostics. FLLY will explain what happened, which
            parameters contributed, and what to investigate next.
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
    </section>
  );
}
