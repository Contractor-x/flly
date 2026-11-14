import type { CalculationResult } from '../../engine/engineeringEngine';
import type { SimulationRunResult } from '../../engine/simulationEngine';
import { Icon } from '../ui/Icon';
import { AnalysisDock } from '../workspace/AnalysisDock';

interface FlightViewProps {
  performance: CalculationResult;
  simulationResult: SimulationRunResult | null;
  partCount: number;
  canRun: boolean;
  onRun: () => void;
}

export function FlightView({
  performance,
  simulationResult,
  partCount,
  canRun,
  onRun
}: FlightViewProps) {
  const weight = performance.weight.value;
  const thrustToWeight = weight > 0 ? performance.thrust.value / weight : 0;
  const liftToWeight = weight > 0 ? performance.lift.value / weight : 0;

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
            <span className="fact__value">
              {performance.totalMass.value.toLocaleString()}
              <span className="fact__unit">{performance.totalMass.unit}</span>
            </span>
          </div>
          <div className="fact">
            <span className="fact__label">Thrust / weight</span>
            <span className="fact__value">{thrustToWeight.toFixed(2)}</span>
          </div>
          <div className="fact">
            <span className="fact__label">Lift / weight</span>
            <span className="fact__value">{liftToWeight.toFixed(2)}</span>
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
        canRun={canRun}
        onRun={onRun}
      />
    </section>
  );
}
