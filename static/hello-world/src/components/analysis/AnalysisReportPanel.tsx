import type { AnalysisReport } from '../../engine/diagnosticsEngine';
import { Badge } from '../ui/Badge';
import { Icon } from '../ui/Icon';
import { DiagnosticList } from './DiagnosticList';

interface AnalysisReportPanelProps {
  report: AnalysisReport;
  onExport: () => void;
}

const SEVERITY_ORDER = ['critical', 'error', 'warning', 'info'] as const;

/**
 * Versioned report surface.
 *
 * The panel shows exactly what the export contains: configuration identity,
 * model versions, measured metrics, observations, findings, and limitations.
 * The export is the same serialised document the tests round-trip.
 */
export function AnalysisReportPanel({ report, onExport }: AnalysisReportPanelProps) {
  const counts = report.diagnostics.reduce<Record<string, number>>((tally, diagnostic) => {
    tally[diagnostic.severity] = (tally[diagnostic.severity] ?? 0) + 1;
    return tally;
  }, {});

  const engineeringMetrics = report.engineering.metrics;
  const performanceMetrics = report.performance?.metrics ?? [];

  return (
    <div className="report">
      <div className="report__bar">
        <div>
          <h3 className="report__title">Analysis report</h3>
          <p className="report__subtitle">
            Schema v{report.schemaVersion} · {report.kind} · {report.models.engineering}
            {report.models.flight ? ` · ${report.models.flight}` : ''}
          </p>
        </div>
        <button type="button" className="button button--quiet" onClick={onExport}>
          <Icon name="download" size={14} />
          Export JSON
        </button>
      </div>

      <div className="report__facts">
        <div className="report__fact">
          <span className="report__fact-label">Configuration</span>
          <span className="report__fact-value">{report.configuration.name}</span>
        </div>
        <div className="report__fact">
          <span className="report__fact-label">Revision</span>
          <span className="report__fact-value">{report.configuration.revision}</span>
        </div>
        <div className="report__fact">
          <span className="report__fact-label">Components</span>
          <span className="report__fact-value">{report.configuration.componentCount}</span>
        </div>
        <div className="report__fact">
          <span className="report__fact-label">Report model</span>
          <span className="report__fact-value">{report.modelVersion}</span>
        </div>
        <div className="report__fact">
          <span className="report__fact-label">Condition</span>
          <span className="report__fact-value">
            {report.condition.airspeedMs} m/s · {report.condition.angleOfAttackDeg}° ·{' '}
            {Math.round(report.condition.throttle * 100)}%
          </span>
        </div>
        <div className="report__fact">
          <span className="report__fact-label">Generated</span>
          <span className="report__fact-value">{report.generatedAt ?? 'Not stamped'}</span>
        </div>
      </div>

      <div className="report__counts">
        <span className="report__counts-label">Findings</span>
        {SEVERITY_ORDER.map((severity) => (
          <Badge
            key={severity}
            tone={
              severity === 'critical' || severity === 'error'
                ? 'danger'
                : severity === 'warning'
                  ? 'caution'
                  : 'info'
            }
          >
            {counts[severity] ?? 0} {severity}
          </Badge>
        ))}
      </div>

      <div className="report__columns">
        <section className="report__section">
          <h4 className="report__section-title">Engineering metrics</h4>
          <table className="report__table">
            <tbody>
              {engineeringMetrics.map((metric) => (
                <tr key={metric.parameter}>
                  <th scope="row">{metric.parameter}</th>
                  <td>{formatMetric(metric.value)}</td>
                  <td className="report__unit">{metric.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {performanceMetrics.length > 0 ? (
          <section className="report__section">
            <h4 className="report__section-title">Performance metrics</h4>
            <table className="report__table">
              <tbody>
                {performanceMetrics.map((metric) => (
                  <tr key={metric.parameter}>
                    <th scope="row">{metric.parameter}</th>
                    <td>{formatMetric(metric.value)}</td>
                    <td className="report__unit">{metric.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}
      </div>

      {report.performance && report.performance.observations.length > 0 ? (
        <section className="report__section">
          <h4 className="report__section-title">Performance observations</h4>
          <ul className="report__list">
            {report.performance.observations.map((observation) => (
              <li key={observation}>{observation}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="report__section">
        <h4 className="report__section-title">
          Findings <span className="report__section-count">{report.diagnostics.length}</span>
        </h4>
        <DiagnosticList diagnostics={report.diagnostics} />
      </section>

      <section className="report__section">
        <h4 className="report__section-title">Limitations</h4>
        <ul className="report__list report__list--limits">
          {report.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function formatMetric(value: number): string {
  if (!Number.isFinite(value)) {
    return '—';
  }
  const magnitude = Math.abs(value);
  if (magnitude !== 0 && magnitude < 1) {
    return value.toFixed(3).replace(/\.?0+$/, '');
  }
  if (Number.isInteger(value)) {
    return value.toLocaleString();
  }
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}
