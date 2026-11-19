import type { AircraftConfiguration } from '../../types/aerospace.ts';
import type { CalculationResult } from '../../engine/engineeringEngine.ts';
import type { AnalysisReport } from '../../engine/diagnosticsEngine.ts';
import { findAircraft } from '../../data/aircraftRegistry.ts';
import { scalarValue } from '../../engine/engineering/result.ts';

/**
 * Educational build score for demo and reflection. It rewards mixed-source
 * assemblies, clean engineering and low findings. It is not an engineering
 * certification or an airworthiness measure.
 */

interface DesignScoreProps {
  aircraft: AircraftConfiguration;
  performance: CalculationResult;
  report: AnalysisReport;
}

function scoreBuild(aircraft: AircraftConfiguration, performance: CalculationResult, report: AnalysisReport) {
  const sources = new Set(
    aircraft.components.map((component) => component.componentId.split('-')[0] ?? 'unknown')
  );
  const mix = Math.min(40, sources.size * 8);
  const thrustWeight = scalarValue(performance.forceBalance.thrustToWeight) ?? 0;
  const propulsion = Math.min(30, Math.max(0, Math.round(thrustWeight * 30)));
  const findings = Math.max(0, 30 - report.diagnostics.length * 6);
  return {
    total: Math.min(100, mix + propulsion + findings),
    mix,
    propulsion,
    findings,
    sources: sources.size,
    example: [...sources].slice(0, 4).map((id) => findAircraft(id)?.short ?? id)
  };
}

export function DesignScore({ aircraft, performance, report }: DesignScoreProps) {
  const score = scoreBuild(aircraft, performance, report);

  return (
    <div className="design-score">
      <div className="design-score__head">
        <div>
          <p className="view-sheet__kicker">Build score</p>
          <h2>{score.total}<span>/100</span></h2>
        </div>
        <p className="design-score__note">
          A demo metric for mixed-source builds. Not an engineering certification.
        </p>
      </div>
      <div className="design-score__bars">
        <div>
          <span>Mixed aircraft sources ({score.sources})</span>
          <i><b style={{ width: `${(score.mix / 40) * 100}%` }} /></i>
          <strong>{score.mix}/40</strong>
        </div>
        <div>
          <span>Thrust / weight</span>
          <i><b style={{ width: `${(score.propulsion / 30) * 100}%` }} /></i>
          <strong>{score.propulsion}/30</strong>
        </div>
        <div>
          <span>Few findings</span>
          <i><b style={{ width: `${(score.findings / 30) * 100}%` }} /></i>
          <strong>{score.findings}/30</strong>
        </div>
      </div>
      {score.example.length > 0 ? (
        <p className="design-score__sources">Sources: {score.example.join(' · ')}</p>
      ) : null}
    </div>
  );
}
