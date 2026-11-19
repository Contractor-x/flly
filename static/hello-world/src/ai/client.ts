import type { AnalysisReport } from '../engine/diagnosticsEngine.ts';
import type {
  AiErrorBody,
  AiGatewayStatus,
  AiResult,
  ExplainDiagnosticsResult
} from './contracts.ts';
import { buildExplainRequest } from './evidence.ts';
import type { AiTransport } from './transport.ts';

/**
 * Application-facing AI client.
 *
 * The client owns one rule the UI should not have to repeat: an AI request is
 * always derived from a report and never writes to it. The report object is
 * passed through `buildExplainRequest`, which only reads. The result is a
 * separate value that a component may render beside the report.
 */

export class AiClient {
  readonly #transport: AiTransport;

  constructor(transport: AiTransport) {
    this.#transport = transport;
  }

  get transport(): AiTransport {
    return this.#transport;
  }

  async status(): Promise<AiResult<AiGatewayStatus>> {
    return this.#transport.status();
  }

  async explainDiagnostics(
    report: AnalysisReport
  ): Promise<AiResult<ExplainDiagnosticsResult>> {
    if (report.diagnostics.length === 0) {
      return {
        ok: false,
        error: {
          code: 'NO_FINDINGS',
          message:
            'This report has no findings to explain. A clean screen is not an airworthiness finding.'
        }
      };
    }
    const request = buildExplainRequest(report);
    if (request.evidence.length === 0) {
      return {
        ok: false,
        error: {
          code: 'NO_FINDINGS',
          message: 'This report has no diagnostic evidence to send.'
        }
      };
    }
    return this.#transport.explainDiagnostics(request);
  }
}

/** The finding title an explanation refers to, when it matches the report. */
export function findingTitle(
  report: AnalysisReport,
  diagnosticId: string
): string | null {
  const [code, index] = diagnosticId.split('#');
  if (!code || !index) {
    return null;
  }
  const diagnostic = report.diagnostics[Number(index) - 1];
  if (!diagnostic || diagnostic.code !== code) {
    return null;
  }
  return diagnostic.title;
}

export type { AiErrorBody };
