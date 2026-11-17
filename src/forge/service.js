/**
 * Transport-independent FLL Jira service.
 *
 * This module contains all validation, authorization checks, and orchestration.
 * It depends only on two injected interfaces — a JiraClient and a key/value
 * store — so the whole workflow is testable without a Forge site or network.
 */

import { createHash } from 'node:crypto';
import {
  LIMITS,
  configurationId,
  issueKey,
  ok,
  projectKey,
  requireEnum,
  requireLimit,
  requireObject,
  requireString,
  callerOf
} from './contracts.js';
import { ForgeError, invalidInput, notFound } from './errors.js';
import {
  investigationDocument,
  normaliseReport,
  reportLinkComment
} from './document.js';

const REPORT_KINDS = ['analysis', 'simulation'];

function checksumOf(report) {
  return `sha256:${createHash('sha256').update(JSON.stringify(report)).digest('hex')}`;
}

function summaryOf(report, findings) {
  const first = findings[0];
  const base = `FLL investigation: ${report.configuration.name} r${report.configuration.revision}`;
  return first ? `${base} — ${first.code}` : base;
}

export function createJiraService({ jira, store, clock = () => new Date() }) {
  if (!jira || !store) {
    throw new Error('createJiraService requires a Jira client and a store.');
  }

  const associationKey = (id) => `flly:jira:config:${id}`;
  const linkPrefix = (id) => `flly:jira:report:${id}:`;
  const linkKey = (id, reportId) => `flly:jira:report:${id}:${reportId}`;

  async function saveAssociation(id, projectKeyValue, caller) {
    await store.set(associationKey(id), {
      configurationId: id,
      projectKey: projectKeyValue,
      updatedAt: clock().toISOString(),
      ...(caller ? { accountId: caller } : {})
    });
  }

  async function saveLink({ id, reportId, issue, checksum, report, kind, caller }) {
    await store.set(linkKey(id, reportId), {
      configurationId: id,
      reportId,
      issueKey: issue.key,
      issue: {
        key: issue.key,
        summary: issue.summary,
        status: issue.status,
        statusCategory: issue.statusCategory,
        issueType: issue.issueType,
        projectKey: issue.projectKey
      },
      checksum,
      kind,
      findingCodes: report.diagnostics.map((item) => item.code),
      createdAt: clock().toISOString(),
      ...(caller ? { accountId: caller } : {})
    });
  }

  return {
    async getContext(payload) {
      requireObject(payload, 'payload');
      const limit = requireLimit(payload.limit, 'limit', LIMITS.projects);
      const context = await jira.getContext(limit);
      return ok(context);
    },

    async getIssue(payload) {
      requireObject(payload, 'payload');
      const key = issueKey(payload.issueKey);
      const issue = await jira.getIssue(key);
      return ok({ found: issue !== null, issue });
    },

    async listIssueTypes(payload) {
      requireObject(payload, 'payload');
      const key = projectKey(payload.projectKey);
      const types = await jira.listIssueTypes(key);
      return ok({ projectKey: key, issueTypes: types });
    },

    async associate(payload, request) {
      requireObject(payload, 'payload');
      const id = configurationId(payload.configurationId);
      const key = projectKey(payload.projectKey);
      const caller = callerOf(request);
      await saveAssociation(id, key, caller);
      return ok({ configurationId: id, projectKey: key, associatedAt: clock().toISOString() });
    },

    async getAssociation(payload) {
      requireObject(payload, 'payload');
      const id = configurationId(payload.configurationId);
      const stored = await store.get(associationKey(id));
      if (!stored || stored.configurationId !== id) {
        return ok({ found: false, association: null });
      }
      return ok({ found: true, association: stored });
    },

    async createInvestigation(payload, request) {
      requireObject(payload, 'payload');
      const id = configurationId(payload.configurationId);
      const key = projectKey(payload.projectKey);
      const typeId = requireString(payload.issueTypeId, 'issueTypeId', { max: 60 });
      const codes = payload.findingCodes;
      if (!Array.isArray(codes) || codes.length === 0 || codes.length > LIMITS.findings) {
        throw invalidInput(`Select 1-${LIMITS.findings} diagnostic finding(s).`);
      }
      const findingCodes = [...new Set(codes.map((code) => requireString(code, 'findingCode', { max: 60 })))];
      const report = normaliseReport(payload.report);

      const available = await jira.listIssueTypes(key);
      if (!available.some((type) => type.id === typeId)) {
        throw invalidInput('The selected issue type is not available in this Jira project.');
      }

      const known = new Set(report.diagnostics.map((item) => item.code));
      if (findingCodes.some((code) => !known.has(code))) {
        throw invalidInput('A selected finding is not present in the supplied report.');
      }

      const selected = report.diagnostics.filter((item) => findingCodes.includes(item.code));
      const checksum = checksumOf(report);
      const description = investigationDocument(report, findingCodes, checksum);

      const created = await jira.createIssue({
        projectKeyValue: key,
        issueTypeId: typeId,
        summary: summaryOf(report, selected).slice(0, LIMITS.summary),
        description,
        labels: ['flly', 'fll-investigation']
      });

      const caller = callerOf(request);
      await saveAssociation(id, key, caller);
      await saveLink({
        id,
        reportId: checksum.slice(7, 19),
        issue: {
          key: created.key,
          summary: summaryOf(report, selected),
          status: 'To Do',
          statusCategory: 'To Do',
          issueType: available.find((type) => type.id === typeId)?.name ?? 'Task',
          projectKey: key
        },
        checksum,
        report,
        kind: 'analysis',
        caller
      });

      return ok({
        issueKey: created.key,
        issueId: created.id,
        issueUrl: created.self,
        projectKey: key,
        checksum,
        findingCodes,
        createdAt: clock().toISOString()
      });
    },

    async linkReport(payload, request) {
      requireObject(payload, 'payload');
      const id = configurationId(payload.configurationId);
      const key = issueKey(payload.issueKey);
      const kind = requireEnum(payload.kind ?? 'analysis', 'kind', REPORT_KINDS);
      const report = normaliseReport(payload.report);

      // Re-check access at call time: a stored link is never enough to read or
      // write an issue the caller can no longer see.
      const issue = await jira.getIssue(key);
      if (issue === null) {
        throw notFound('The issue is not available to this user.');
      }
      if (kind === 'simulation' && !payload.report?.simulationIncluded) {
        throw invalidInput('A simulation link must include saved simulation telemetry.');
      }

      const checksum = checksumOf(report);
      await jira.addComment(
        key,
        reportLinkComment(report, checksum, issue.key, kind)
      );

      const caller = callerOf(request);
      await saveLink({
        id,
        reportId: checksum.slice(7, 19),
        issue,
        checksum,
        report,
        kind,
        caller
      });

      return ok({
        issueKey: issue.key,
        issue: {
          key: issue.key,
          summary: issue.summary,
          status: issue.status,
          statusCategory: issue.statusCategory,
          issueType: issue.issueType,
          projectKey: issue.projectKey
        },
        checksum,
        kind,
        createdAt: clock().toISOString()
      });
    },

    async listLinks(payload) {
      requireObject(payload, 'payload');
      const id = configurationId(payload.configurationId);
      const limit = requireLimit(payload.limit, 'limit', LIMITS.links);
      const stored = await store.list(linkPrefix(id), limit);
      const links = stored
        .map((entry) => entry.value)
        .filter((value) => value && value.configurationId === id)
        .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
        .slice(0, limit);
      return ok({ configurationId: id, links, count: links.length });
    }
  };
}

/** Wrap any thrown value in a safe resolver error envelope. */
export async function runResolver(serviceMethod, payload, request) {
  try {
    return await serviceMethod(payload, request);
  } catch (error) {
    if (error instanceof ForgeError) {
      return {
        contractVersion: 1,
        error: { code: error.code, message: error.message }
      };
    }
    return {
      contractVersion: 1,
      error: {
        code: 'INTERNAL',
        message: 'FLL could not complete the Jira action.'
      }
    };
  }
}

