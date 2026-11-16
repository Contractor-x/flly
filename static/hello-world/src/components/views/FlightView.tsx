import type { CalculationResult } from '../../engine/engineeringEngine';
import type { SimulationRunResult } from '../../engine/simulationEngine';
import type { AnalysisReport } from '../../engine/diagnosticsEngine';
import { Icon } from '../ui/Icon';
import { formatScalar, scalarTitle, scalarUnit } from '../ui/display.ts';
import { AnalysisDock } from '../workspace/AnalysisDock';

interface FlightViewProps {
  performance: CalculationResult;
  simulationResult: SimulationRunResult | null;
  report: AnalysisReport;
  partCount: number;
  canRun: boolean;
  onRun: () => void;
  onExportReport: () => void;
}

export function FlightView({
  performance,
  simulationResult,
  report,
  partCount,
  canRun,
  onRun,
  onExportReport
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

        <button
          type="button"
          className="button button--primary"
          onClick={onRun}
          disabled={!canRun}
        >
          <Icon name="play" size={14} />
          {simulationResult ? 'Run again' : 'Run flight test'}
        </button>
      </div>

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
