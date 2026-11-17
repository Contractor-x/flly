/**
 * Forge/Jira adapter — the only module that imports `@forge/api`.
 *
 * All calls are made with `api.asUser()`, so Atlassian enforces the caller's
 * Jira permissions server-side. Paths are built with the official `route`
 * tagged template to prevent traversal and query injection. Raw response
 * bodies are never returned; statuses become controlled ForgeErrors.
 */

import api, { route } from '@forge/api';
import { ForgeError, statusError, upstreamError } from './errors.js';

async function request(path, options = {}) {
  let response;
  try {
    response = await api.asUser().requestJira(path, {
      method: options.method ?? 'GET',
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(options.headers ?? {})
      }
    });
  } catch {
    // The SDK may throw before a response exists (missing user grant, network
    // failure). Do not surface its message, which can contain request detail.
    throw new ForgeError(
      'UNAUTHORIZED',
      'Jira could not be reached for this user. Grant access to FLL and retry.'
    );
  }

  const problem = statusError(response.status);
  if (problem) {
    throw problem;
  }

  try {
    return await response.json();
  } catch {
    throw upstreamError();
  }
}

function mapProject(project) {
  return {
    key: project.key,
    name: project.name,
    id: project.id,
    projectTypeKey: project.projectTypeKey ?? 'software',
    issueTypes: Array.isArray(project.issueTypes)
      ? project.issueTypes
          .filter((type) => type && typeof type.id === 'string')
          .slice(0, 20)
          .map((type) => ({
            id: type.id,
            name: type.name ?? type.id,
            subtask: type.subtask === true
          }))
      : []
  };
}

export function createForgeJiraClient() {
  return {
    /** Site identity and projects the current user can browse. */
    async getContext(limit) {
      const serverInfo = await request(route`/rest/api/3/serverInfo`);
      const projects = await request(
        route`/rest/api/3/project/search?maxResults=${String(limit)}`
      );
      return {
        site: {
          baseUrl: serverInfo.baseUrl ?? '',
          id: serverInfo.id ?? '',
          version: serverInfo.version ?? ''
        },
        projects: (Array.isArray(projects.values) ? projects.values : [])
          .filter((project) => project && project.key)
          .map(mapProject)
      };
    },

    /** Issue types available for a project, excluding subtasks. */
    async listIssueTypes(projectKeyValue) {
      const data = await request(
        route`/rest/api/3/issue/createmeta/${projectKeyValue}/issuetypes`
      );
      return (Array.isArray(data.values) ? data.values : [])
        .filter((type) => type && typeof type.id === 'string' && type.subtask !== true)
        .slice(0, 20)
        .map((type) => ({ id: type.id, name: type.name ?? type.id }));
    },

    /** A bounded issue context, or null when the user cannot see the issue. */
    async getIssue(issueKeyValue) {
      const fields = 'summary,status,issuetype,project';
      const issue = await request(
        route`/rest/api/3/issue/${issueKeyValue}?fields=${fields}`
      );
      if (!issue || typeof issue.key !== 'string') {
        return null;
      }
      const values = issue.fields ?? {};
      return {
        key: issue.key,
        id: issue.id ?? '',
        summary: values.summary ?? '',
        status: values.status?.name ?? 'Unknown',
        statusCategory: values.status?.statusCategory?.name ?? 'Undefined',
        issueType: values.issuetype?.name ?? 'Unknown',
        projectKey: values.project?.key ?? ''
      };
    },

    async createIssue({ projectKeyValue, issueTypeId, summary, description, labels }) {
      const created = await request(route`/rest/api/3/issue`, {
        method: 'POST',
        body: {
          fields: {
            project: { key: projectKeyValue },
            issuetype: { id: issueTypeId },
            summary,
            description,
            labels
          }
        }
      });
      if (!created || typeof created.key !== 'string') {
        throw upstreamError();
      }
      return { key: created.key, id: created.id ?? '', self: created.self ?? '' };
    },

    async addComment(issueKeyValue, body) {
      await request(route`/rest/api/3/issue/${issueKeyValue}/comment`, {
        method: 'POST',
        body: { body }
      });
    }
  };
}
