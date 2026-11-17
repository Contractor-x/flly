import type { AnalysisReport } from '../engine/diagnosticsEngine.ts';
import {
  RESOLVERS,
  type Association,
  type JiraContext,
  type JiraIssue,
  type JiraIssueType,
  type JiraResult,
  type ReportLink
} from './contracts.ts';
import type { JiraTransport } from './transport.ts';

/**
 * Application-facing Jira client.
 *
 * It projects an AnalysisReport into the small, typed payload the resolver
 * accepts. The report is only read: creating an issue or linking a report never
 * edits the deterministic document or its findings.
 */

export interface JiraReportPayload {
  configuration: { id: string; name: string; revision: number };
  models: { engineering: string; flight?: string };
  condition: {
    airspeedMs: number;
    altitudeM: number;
    angleOfAttackDeg: number;
    throttle: number;
  };
  diagnostics: Array<{
    code: string;
    severity: string;
    title: string;
    primaryFinding: string;
    evidence: Array<{ parameter: string; value: number; unit: string }>;
  }>;
  limitations: string[];
}

export function reportPayload(report: AnalysisReport): JiraReportPayload {
  return {
    configuration: {
      id: report.configuration.id,
      name: report.configuration.name,
      revision: report.configuration.revision
    },
    models: {
      engineering: report.models.engineering,
      ...(report.models.flight ? { flight: report.models.flight } : {})
    },
    condition: {
      airspeedMs: report.condition.airspeedMs,
      altitudeM: report.condition.altitudeM,
      angleOfAttackDeg: report.condition.angleOfAttackDeg,
      throttle: report.condition.throttle
    },
    diagnostics: report.diagnostics.map((diagnostic) => ({
      code: diagnostic.code,
      severity: diagnostic.severity,
      title: diagnostic.title,
      primaryFinding: diagnostic.primaryFinding,
      evidence: diagnostic.evidence.map((item) => ({
        parameter: item.parameter,
        value: item.value,
        unit: item.unit
      }))
    })),
    limitations: [...report.limitations]
  };
}

export interface CreateInvestigationInput {
  configurationId: string;
  projectKey: string;
  issueTypeId: string;
  findingCodes: string[];
  report: AnalysisReport;
}

export interface CreatedInvestigation {
  issueKey: string;
  issueId: string;
  issueUrl: string;
  projectKey: string;
  checksum: string;
  findingCodes: string[];
  createdAt: string;
}

export interface LinkReportInput {
  configurationId: string;
  issueKey: string;
  kind: 'analysis' | 'simulation';
  report: AnalysisReport;
  simulationIncluded?: boolean;
}

export interface LinkedReport {
  issueKey: string;
  issue: JiraIssue;
  checksum: string;
  kind: 'analysis' | 'simulation';
  createdAt: string;
}

export class JiraClient {
  readonly #transport: JiraTransport;

  constructor(transport: JiraTransport) {
    this.#transport = transport;
  }

  get transport(): JiraTransport {
    return this.#transport;
  }

  getContext(limit = 12): Promise<JiraResult<JiraContext>> {
    return this.#transport.invoke(RESOLVERS.GET_CONTEXT, { limit });
  }

  getIssue(issueKey: string): Promise<JiraResult<{ found: boolean; issue: JiraIssue | null }>> {
    return this.#transport.invoke(RESOLVERS.GET_ISSUE, { issueKey });
  }

  listIssueTypes(projectKey: string): Promise<JiraResult<{ projectKey: string; issueTypes: JiraIssueType[] }>> {
    return this.#transport.invoke(RESOLVERS.LIST_ISSUE_TYPES, { projectKey });
  }

  associate(configurationId: string, projectKey: string): Promise<JiraResult<Association>> {
    return this.#transport.invoke(RESOLVERS.ASSOCIATE, { configurationId, projectKey });
  }

  getAssociation(configurationId: string): Promise<JiraResult<{ found: boolean; association: Association | null }>> {
    return this.#transport.invoke(RESOLVERS.GET_ASSOCIATION, { configurationId });
  }

  createInvestigation(input: CreateInvestigationInput): Promise<JiraResult<CreatedInvestigation>> {
    return this.#transport.invoke(RESOLVERS.CREATE_INVESTIGATION, {
      configurationId: input.configurationId,
      projectKey: input.projectKey,
      issueTypeId: input.issueTypeId,
      findingCodes: input.findingCodes,
      report: reportPayload(input.report)
    });
  }

  linkReport(input: LinkReportInput): Promise<JiraResult<LinkedReport>> {
    return this.#transport.invoke(RESOLVERS.LINK_REPORT, {
      configurationId: input.configurationId,
      issueKey: input.issueKey,
      kind: input.kind,
      report: reportPayload(input.report),
      ...(input.simulationIncluded ? { simulationIncluded: true } : {})
    });
  }

  listLinks(configurationId: string, limit = 20): Promise<JiraResult<{ configurationId: string; links: ReportLink[]; count: number }>> {
    return this.#transport.invoke(RESOLVERS.LIST_LINKS, { configurationId, limit });
  }
}
