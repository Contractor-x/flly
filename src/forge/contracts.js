/**
 * Wire contracts and input validation for the FLL Jira resolvers.
 *
 * Every resolver validates its payload here, on the server. A Custom UI cannot
 * bypass a length limit, inject a path, or choose an arbitrary project by
 * sending a crafted payload. These validators are deliberately small and
 * dependency-free so the same rules run in local tests and in Forge.
 */

import { invalidInput } from './errors.js';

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
  LIST_LINKS: 'fllyJiraListLinks',
  JEV_EXPLAIN: 'fllyJevExplain',
  JEV_STATUS: 'fllyJevStatus',
  ISSUE_DOSSIER: 'fllyIssueDossier',
  ISSUE_STATUS: 'fllyIssueStatus',
  LINK_ISSUE: 'fllyLinkIssue',
  TEAMWORK_CONTEXT: 'fllyTeamworkContext'
};

export const LIMITS = {
  projects: 25,
  issueTypes: 20,
  links: 50,
  projectKey: 30,
  issueKey: 30,
  configurationId: 120,
  summary: 200,
  title: 200,
  findings: 12,
  descriptionChars: 24000,
  reportJsonChars: 18000,
  accountId: 100
};

const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,29}$/;
const ISSUE_KEY = /^[A-Z][A-Z0-9_]*-[1-9][0-9]{0,9}$/;
const CONFIGURATION_ID = /^[A-Za-z0-9][A-Za-z0-9._:/#-]{0,119}$/;
const ACCOUNT_ID = /^[A-Za-z0-9:_-]{1,100}$/;

export function requireObject(value, name) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw invalidInput(`${name} must be an object.`);
  }
  return value;
}

export function optionalString(value, name, { min = 1, max, pattern } = {}) {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw invalidInput(`${name} must be a string.`);
  }
  const text = value.trim();
  if (text.length < min || (max !== undefined && text.length > max)) {
    throw invalidInput(`${name} must be ${min}-${max ?? text.length} characters.`);
  }
  if (pattern && !pattern.test(text)) {
    throw invalidInput(`${name} has an invalid format.`);
  }
  return text;
}

export function requireString(value, name, options = {}) {
  const text = optionalString(value, name, options);
  if (text === undefined) {
    throw invalidInput(`${name} is required.`);
  }
  return text;
}

export function requireEnum(value, name, allowed) {
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw invalidInput(`${name} must be one of ${allowed.join(', ')}.`);
  }
  return value;
}

export function requireLimit(value, name, maximum) {
  if (value === undefined) {
    return Math.min(10, maximum);
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > maximum) {
    throw invalidInput(`${name} must be an integer from 1 to ${maximum}.`);
  }
  return value;
}

export function projectKey(value, name = 'projectKey') {
  return requireString(value, name, {
    max: LIMITS.projectKey,
    pattern: PROJECT_KEY
  });
}

export function issueKey(value, name = 'issueKey') {
  return requireString(value, name, {
    max: LIMITS.issueKey,
    pattern: ISSUE_KEY
  });
}

export function configurationId(value, name = 'configurationId') {
  return requireString(value, name, {
    max: LIMITS.configurationId,
    pattern: CONFIGURATION_ID
  });
}

export function accountId(value) {
  if (value === undefined || value === null) {
    return undefined;
  }
  return optionalString(value, 'accountId', {
    max: LIMITS.accountId,
    pattern: ACCOUNT_ID
  });
}

/** A caller's identity from the resolver context, validated or omitted. */
export function callerOf(request) {
  const context = request && typeof request.context === 'object' && request.context !== null
    ? request.context
    : {};
  return accountId(context.accountId);
}

export function ok(data) {
  return { contractVersion: FORGE_CONTRACT_VERSION, data };
}

export function fail(code, message) {
  return { contractVersion: FORGE_CONTRACT_VERSION, error: { code, message } };
}
