import type { CalculationResult } from '../../engine/engineeringEngine';
import type { SimulationRunResult, SimulationOptions } from '../../engine/simulationEngine';
import type { AnalysisReport } from '../../engine/diagnosticsEngine';
import { Icon } from '../ui/Icon';
import { Badge } from '../ui/Badge';
import { formatScalar, scalarTitle, scalarUnit } from '../ui/display.ts';
import { AnalysisDock } from '../workspace/AnalysisDock';
import { FlightProfile } from '../analysis/FlightProfile.tsx';
import { DesignScore } from '../analysis/DesignScore.tsx';
import { CompareAircraft } from '../analysis/CompareAircraft.tsx';
import type { AircraftConfiguration } from '../../types/aerospace';

interface FlightViewProps {
  performance: CalculationResult;
  simulationResult: SimulationRunResult | null;
  report: AnalysisReport;
  aircraft: AircraftConfiguration;
  partCount: number;
  options: Partial<SimulationOptions>;
  onOptionsChange: (options: Partial<SimulationOptions>) => void;
  canRun: boolean;
  onRun: () => void;
  onExportReport: () => void;
  onCreateIssue: () => void;
}

export function FlightView({
  performance,
  simulationResult,
  report,
  aircraft,
  partCount,
  options,
  onOptionsChange,
  canRun,
  onRun,
  onExportReport,
  onCreateIssue
}: FlightViewProps) {
  const thrustToWeight = performance.forceBalance.thrustToWeight;
  const liftToWeight = performance.forceBalance.liftToWeight;

  return (
    <section className="view-sheet" aria-labelledby="flight-view-title">
      <p className="view-sheet__kicker">Flight test</p>
      <h1 className="view-sheet__title" id="flight-view-title">
        Put the airframe through a fixed-step run.
      </h1>
      <p className="view-sheet__lede">
        FLLY evaluates this configuration with a deterministic point-mass model. Each run records
        telemetry, state transitions, and the evidence behind every finding.
      </p>

      <div className="flight-brief">
        <div className="flight-brief__facts">
          <div className="fact">
            <span className="fact__label">Mass</span>
            <span className="fact__value" title={scalarTitle(performance.mass.totalMassKg)}>
              {formatScalar(performance.mass.totalMassKg)}
              <span className="fact__unit">{scalarUnit(performance.mass.totalMassKg)}</span>
            </span>
          </div>
          <div className="fact">
            <span className="fact__label">Thrust / weight</span>
            <span className="fact__value" title={scalarTitle(thrustToWeight)}>
              {formatScalar(thrustToWeight, 2)}
            </span>
          </div>
          <div className="fact">
            <span className="fact__label">Lift / weight</span>
            <span className="fact__value" title={scalarTitle(liftToWeight)}>
              {formatScalar(liftToWeight, 2)}
            </span>
          </div>
          <div className="fact">
            <span className="fact__label">Installed parts</span>
            <span className="fact__value">{partCount}</span>
          </div>
        </div>

        <div className="flight-controls">
          <label>
            <span>Runway (m)</span>
            <input
              type="number"
              min={200}
              max={6000}
              step={100}
              value={options.runwayLengthM ?? 1200}
              onChange={(event) =>
                onOptionsChange({ ...options, runwayLengthM: Number(event.target.value) })
              }
            />
          </label>
          <label>
            <span>Cruise altitude (m)</span>
            <input
              type="number"
              min={100}
              max={12000}
              step={100}
              value={options.cruiseAltitudeM ?? 1000}
              onChange={(event) =>
                onOptionsChange({ ...options, cruiseAltitudeM: Number(event.target.value) })
              }
            />
          </label>
          <label>
            <span>Cruise time (s)</span>
            <input
              type="number"
              min={0}
              max={600}
              step={10}
              value={options.cruiseDurationSeconds ?? 30}
              onChange={(event) =>
                onOptionsChange({ ...options, cruiseDurationSeconds: Number(event.target.value) })
              }
            />
          </label>
        </div>

        <button
          type="button"
          className="button button--primary"
          onClick={onRun}
          disabled={!canRun}
        >
          <Icon name="play" size={14} />
          {simulationResult ? 'Run again' : 'Run flight test'}
        </button>
        <button
          type="button"
          className="button button--quiet"
          onClick={onCreateIssue}
          disabled={!simulationResult || report.diagnostics.length === 0}
          title="Create a Jira investigation issue from this report"
        >
          <Icon name="link" size={14} />
          Send findings to Jira
        </button>
      </div>

      <CompareAircraft />
      <DesignScore aircraft={aircraft} performance={performance} report={report} />

      {simulationResult && simulationResult.telemetry.length > 0 ? (
        <FlightProfile telemetry={simulationResult.telemetry} events={simulationResult.events} />
      ) : null}

      {simulationResult ? (
        <div className="flight-results">
          <div className="flight-results__head">
            <div>
              <p className="view-sheet__kicker">Test result</p>
              <h2 className="report__title">
                {simulationResult.status === 'completed' ? 'Flight completed' : 'Flight ended early'}
              </h2>
            </div>
            <Badge tone={simulationResult.status === 'completed' ? 'good' : 'danger'}>
              {simulationResult.finalState.replace(/-/g, ' ')}
            </Badge>
          </div>
          <div className="flight-results__grid">
            <div><span>Take-off distance</span><strong>{simulationResult.summary.takeoffDistanceM?.toFixed(1) ?? '—'} m</strong></div>
            <div><span>Max airspeed</span><strong>{simulationResult.summary.maxAirspeedMs.toFixed(1)} m/s</strong></div>
            <div><span>Max altitude</span><strong>{simulationResult.summary.maxAltitudeM.toFixed(1)} m</strong></div>
            <div><span>Duration</span><strong>{simulationResult.durationSeconds.toFixed(1)} s</strong></div>
            <div><span>Stall events</span><strong>{simulationResult.summary.stallEvents}</strong></div>
            <div><span>Touchdown sink</span><strong>{simulationResult.summary.touchdownSinkRateMs?.toFixed(2) ?? '—'} m/s</strong></div>
          </div>
          <div className="flight-results__events">
            <h3>Key events ({simulationResult.events.length})</h3>
            <ul className="report__list">
              {simulationResult.events.slice(0, 12).map((event, index) => (
                <li key={`${event.code}-${index}`}>
                  <strong>{event.atSeconds.toFixed(1)}s</strong> · {event.message}
                </li>
              ))}
            </ul>
          </div>
          <div className="flight-results__telemetry">
            <h3>Telemetry ({simulationResult.telemetry.length} samples)</h3>
            <table className="report__table">
              <thead><tr><th>t</th><th>State</th><th>Airspeed</th><th>Altitude</th><th>Lift</th><th>Drag</th></tr></thead>
              <tbody>
                {simulationResult.telemetry.slice(0, 10).map((sample, index) => (
                  <tr key={index}>
                    <td>{sample.time.value.toFixed(1)}</td>
                    <td>{sample.state}</td>
                    <td>{sample.airspeed.value.toFixed(1)}</td>
                    <td>{sample.altitude.value.toFixed(1)}</td>
                    <td>{sample.lift.value.toFixed(0)}</td>
                    <td>{sample.drag.value.toFixed(0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <AnalysisDock
        performance={performance}
        simulationResult={simulationResult}
        report={report}
        canRun={canRun}
        onRun={onRun}
        onExportReport={onExportReport}
      />
    </section>
  );
}
