import type { Diagnostic } from '../../types/aerospace';
import { Badge, SeverityBadge } from '../ui/Badge';

interface DiagnosticListProps {
  diagnostics: Diagnostic[];
  emptyMessage?: string;
}

export function DiagnosticList({
  diagnostics,
  emptyMessage = 'No diagnostics were produced for this run.'
}: DiagnosticListProps) {
  if (diagnostics.length === 0) {
    return (
      <div className="empty">
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="diag-list">
      {diagnostics.map((diagnostic) => (
        <article className="diag" key={diagnostic.code} data-severity={diagnostic.severity}>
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
