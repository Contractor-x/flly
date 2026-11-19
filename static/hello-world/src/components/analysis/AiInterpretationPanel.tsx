import { useMemo, useState } from 'react';
import type { AnalysisReport } from '../../engine/diagnosticsEngine';
import { AiClient, findingTitle } from '../../ai/client';
import type { ExplainDiagnosticsResult } from '../../ai/contracts';
import { createDefaultTransport, type AiTransport } from '../../ai/transport';
import { Badge } from '../ui/Badge';
import { Icon } from '../ui/Icon';


/** Deterministic action mapped from the concept Jev selected. */
const SUGGESTED_ACTIONS: Record<string, string> = {
  'wing-loading': 'Try a wing with a larger reference area or a lighter airframe section.',
  'thrust-margin': 'Try an engine with more thrust or reduce mass to improve thrust-to-weight.',
  'lift-margin': 'Try a wing with a higher maximum lift coefficient or a larger area.',
  'drag-build-up': 'Try a cleaner wing or a different tail section to reduce drag.',
  'cg-envelope': 'Move mass forward or aft to bring the centre of gravity inside the permitted range.',
  'mass-budget': 'Replace a heavy section with a lighter one from another aircraft.',
  'stability-margin': 'Try a larger tail or move the centre of gravity to restore stability.',
  'control-authority': 'Try a larger tail or a different control surface section.',
  'configuration-completeness': 'Attach the missing part or replace the incompatible section.',
  'simulation-condition': 'Rerun the flight test with a different runway or cruise setting.'
};

function suggestedAction(driver: string | null): string | null {
  if (!driver) return null;
  return SUGGESTED_ACTIONS[driver] ?? 'Review this finding against the supplied evidence.';
}

interface AiInterpretationPanelProps {
  report: AnalysisReport;
  /** Injectable for tests and standalone preview. Defaults to build-time config. */
  transport?: AiTransport;
}

/**
 * AI decision support, mounted beside — never inside — the deterministic report.
 *
 * The panel makes no automatic call. A user asks for an interpretation, sees
 * which provider answered, reads the review flags, and keeps the engineering
 * findings unchanged. When no gateway is configured the panel says so; it does
 * not invent an answer.
 */
export function AiInterpretationPanel({ report, transport }: AiInterpretationPanelProps) {
  const activeTransport = useMemo(() => transport ?? createDefaultTransport(), [transport]);
  const client = useMemo(() => new AiClient(activeTransport), [activeTransport]);
  const [state, setState] = useState<
    | { status: 'idle' }
    | { status: 'loading' }
    | { status: 'error'; message: string; code: string }
    | { status: 'done'; result: ExplainDiagnosticsResult }
  >({ status: 'idle' });

  const offline = activeTransport.kind === 'offline';
  const canRun = report.diagnostics.length > 0 && !offline && state.status !== 'loading';

  const run = async (): Promise<void> => {
    setState({ status: 'loading' });
    const result = await client.explainDiagnostics(report);
    if (result.ok) {
      setState({ status: 'done', result: result.value });
      return;
    }
    setState({ status: 'error', message: result.error.message, code: result.error.code });
  };

  const result = state.status === 'done' ? state.result : null;
  const modeBadge = result
    ? result.meta.mode === 'live'
      ? { tone: 'good' as const, label: 'Jev live' }
      : { tone: 'caution' as const, label: 'Mock — not live' }
    : offline
      ? { tone: 'quiet' as const, label: 'Not connected' }
      : { tone: 'info' as const, label: 'Gateway ready' };

  return (
    <section className="ai-panel" aria-labelledby="ai-panel-title">
      <div className="ai-panel__head">
        <div>
          <h2 className="sim-section__title" id="ai-panel-title">
            AI interpretation <Badge tone={modeBadge.tone}>{modeBadge.label}</Badge>
          </h2>
          <p className="ai-panel__lede">
            Decision support over the findings above. The model may only choose from supplied
            concepts; it cannot calculate, change, or replace an engineering value.
          </p>
        </div>
        <button
          type="button"
          className="button button--quiet"
          onClick={() => void run()}
          disabled={!canRun}
          title={
            offline
              ? 'No AI gateway is configured for this build.'
              : report.diagnostics.length === 0
                ? 'There are no findings to explain.'
                : undefined
          }
        >
          <Icon name="info" size={14} />
          {state.status === 'loading' ? 'Explaining…' : 'Explain findings'}
        </button>
      </div>

      {offline ? (
        <p className="ai-panel__note">
          No AI gateway is configured for this build. The deterministic report above is complete
          on its own; nothing here is missing from it.
        </p>
      ) : null}

      {state.status === 'error' ? (
        <div className="ai-panel__error" role="alert">
          <strong>{state.code}</strong>
          <span>{state.message}</span>
          <span className="ai-panel__note">
            Engineering results are unaffected. Retry when the gateway is reachable.
          </span>
        </div>
      ) : null}

      {result ? (
        <div className="ai-panel__result">
          <p className="ai-panel__summary">{result.summary}</p>

          {result.meta.warnings.length > 0 ? (
            <ul className="ai-panel__warnings" aria-label="AI warnings">
              {result.meta.warnings.map((warning) => (
                <li key={warning.code} data-code={warning.code}>
                  <strong>{warning.code}</strong> {warning.message}
                </li>
              ))}
            </ul>
          ) : null}

          <ul className="ai-panel__list">
            {result.explanations.map((explanation) => {
              const title = findingTitle(report, explanation.diagnosticId);
              return (
                <li key={explanation.diagnosticId} className="ai-panel__item">
                  <div className="ai-panel__item-head">
                    <span className="ai-panel__item-title">
                      {title ?? explanation.diagnosticId}
                    </span>
                    <Badge tone={explanation.reviewRequired ? 'caution' : 'good'}>
                      {explanation.reviewRequired ? 'Review required' : 'Confident'}
                    </Badge>
                  </div>
                  <p className="ai-panel__item-line">
                    {explanation.driverLabel
                      ? `Likely driver: ${explanation.driverLabel}`
                      : 'No supplied concept was selected as a likely driver.'}
                    {` · confidence ${Math.round(explanation.confidence * 100)}%`}
                    {explanation.consistency === null
                      ? ''
                      : ` · evidence consistency ${Math.round(explanation.consistency * 100)}%`}
                  </p>
                  {suggestedAction(explanation.likelyDriver) ? (
                    <p className="ai-panel__action">
                      <strong>Suggested action:</strong> {suggestedAction(explanation.likelyDriver)}
                    </p>
                  ) : null}
                  <ul className="ai-panel__uncertainty">
                    {explanation.uncertainty.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>

          {result.ungrounded.length > 0 ? (
            <p className="ai-panel__note">
              Discarded {result.ungrounded.length} identifier(s) the model named but was not
              supplied: {result.ungrounded.join(', ')}.
            </p>
          ) : null}

          <p className="ai-panel__meta">
            {result.meta.provider}
            {result.meta.model ? ` · ${result.meta.model}` : ''} · contract v
            {result.meta.contractVersion} · {result.meta.latencyMs} ms ·{' '}
            {result.meta.authoritativeSource}
          </p>
          <p className="ai-panel__note">{result.meta.disclaimer}</p>
        </div>
      ) : null}
    </section>
  );
}
