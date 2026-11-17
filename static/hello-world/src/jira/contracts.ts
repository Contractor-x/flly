/**
 * Wire contract for the FLL Jira resolvers, version 1.
 *
 * These types mirror `src/forge/contracts.js`. The browser bundle must not
 * import Forge server modules; the version is the compatibility check.
 */

export const FORGE_CONTRACT_VERSION = 1;
export const FLL_JIRA_VERSION = '0.1.0';

export const RESOLVERS = {
  GET_CONTEXT: 'fllyJiraGetContext',
  GET_ISSUE: 'fllyJiraGetIssue',
  LIST_ISSUE_TYPES: 'fllyJiraListIssueTypes',
  ASSOCIATE: 'fllyJiraAssociateConfiguration',
  GET_ASSOCIATION: 'fllyJiraGetAssociation',
  CREATE_INVESTIGATION: 'fllyJiraCreateInvestigation',
  LINK_REPORT: 'fllyJiraLinkReport',
  LIST_LINKS: 'fllyJiraListLinks'
} as const;

/** `UNAVAILABLE` is produced by the local transport, never by a resolver. */
export type ForgeErrorCode =
  | 'UNAVAILABLE'
  | 'INVALID_INPUT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'UPSTREAM_ERROR'
  | 'STORAGE_ERROR'
  | 'INTERNAL';

export interface ForgeEnvelope<T> {
  contractVersion: number;
  data?: T;
  error?: { code: ForgeErrorCode; message: string };
}

export interface JiraSite {
  baseUrl: string;
  id: string;
  version: string;
}

export interface JiraProject {
  key: string;
  name: string;
  id: string;
  projectTypeKey: string;
  issueTypes: Array<{ id: string; name: string; subtask: boolean }>;
}

export interface JiraContext {
  site: JiraSite;
  projects: JiraProject[];
}

export interface JiraIssue {
  key: string;
  id: string;
  summary: string;
  status: string;
  statusCategory: string;
  issueType: string;
  projectKey: string;
}

export interface JiraIssueType {
  id: string;
  name: string;
}

export interface Association {
  configurationId: string;
  projectKey: string;
  updatedAt: string;
  accountId?: string;
}

export interface ReportLink {
  configurationId: string;
  reportId: string;
  issueKey: string;
  issue: JiraIssue;
  checksum: string;
  kind: 'analysis' | 'simulation';
  findingCodes: string[];
  createdAt: string;
  accountId?: string;
}

export type OperationName = keyof typeof RESOLVERS;

export type JiraResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: { code: ForgeErrorCode; message: string } };
