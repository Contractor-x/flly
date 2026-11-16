import type { Diagnostic } from '../../types/aerospace';
import { Badge, SeverityBadge } from '../ui/Badge';

interface DiagnosticListProps {
  diagnostics: Diagnostic[];
  emptyMessage?: string;
}

/**
 * Full diagnostic rendering.
 *
 * The finding, its evidence, and the reason it fired are always visible. The
 * deeper investigation material stays behind a disclosure so a long list stays
 * scannable, but nothing is hidden from a reader who wants to inspect why.
 */
export function DiagnosticList({
  diagnostics,
  emptyMessage = 'No diagnostics were produced for this configuration.'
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
      {diagnostics.map((diagnostic, index) => (
        <article
          className="diag"
          key={`${diagnostic.code}-${diagnostic.title}-${index}`}
          data-severity={diagnostic.severity}
        >
          <div className="diag__head">
            <SeverityBadge severity={diagnostic.severity} />
            <Badge tone="quiet">{diagnostic.code}</Badge>
            <span className="diag__origin">
              {diagnostic.category} · {diagnostic.source}
            </span>
            <h3 className="diag__title">{diagnostic.title}</h3>
          </div>

          <p className="diag__finding">{diagnostic.primaryFinding}</p>

          {diagnostic.rootCause ? (
            <p className="diag__root">
              <span className="diag__label">Root cause</span>
              {diagnostic.rootCause}
            </p>
          ) : null}

          <div className="diag__evidence" aria-label="Evidence values">
            {diagnostic.evidence.map((item, evidenceIndex) => (
              <span className="diag__datum" key={`${item.parameter}-${evidenceIndex}`}>
                <span className="diag__datum-label">{item.parameter}</span>
                <strong>{formatEvidence(item.value)}</strong>
                <span className="diag__datum-unit">{item.unit}</span>
              </span>
            ))}
          </div>

          <details className="diag__details">
            <summary>Why this fired</summary>

            {diagnostic.contributingFactors.length > 0 ? (
              <div className="diag__block">
                <h4 className="diag__label">Contributing factors</h4>
                <ul className="diag__list">
                  {diagnostic.contributingFactors.map((factor, factorIndex) => (
                    <li key={`${factor}-${factorIndex}`}>{factor}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="diag__block">
              <h4 className="diag__label">Explanation</h4>
              <p className="diag__text">{diagnostic.explanation}</p>
            </div>

            <div className="diag__block">
              <h4 className="diag__label">Assumptions</h4>
              <ul className="diag__list">
                {diagnostic.assumptions.map((assumption, assumptionIndex) => (
                  <li key={`${assumption}-${assumptionIndex}`}>{assumption}</li>
                ))}
              </ul>
            </div>

            <div className="diag__block">
              <h4 className="diag__label">Investigate next</h4>
              <ul className="diag__list diag__list--actions">
                {diagnostic.investigationSuggestions.map((suggestion, suggestionIndex) => (
                  <li key={`${suggestion}-${suggestionIndex}`}>{suggestion}</li>
                ))}
              </ul>
            </div>
          </details>
        </article>
      ))}
    </div>
  );
}

function formatEvidence(value: number): string {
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
  return value.toFixed(2).replace(/\.?0+$/, '');
}
