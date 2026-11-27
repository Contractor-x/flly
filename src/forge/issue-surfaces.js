/**
 * Atlassian-native surfaces for issue panel, issue context and project page.
 *
 * Reads the FLL build record stored in KVS by the Jira view and returns a small
 * dossier for issue surfaces. All calls are validated; no Jira response body or
 * credential is ever returned.
 */

const CONTRACT_VERSION = 1;

function ok(data) {
  return { contractVersion: CONTRACT_VERSION, data };
}

function keyOf(issueKey) {
  return `flly:issue:${String(issueKey).toUpperCase()}`;
}

function safeKey(value) {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().toUpperCase();
  return /^[A-Z][A-Z0-9_]*-[1-9][0-9]{0,9}$/.test(trimmed) ? trimmed : undefined;
}

/** Dossier for a Jira issue panel: linked configuration + stored build link. */
export async function issueDossier(payload, store) {
  const issueKey = safeKey(payload?.issueKey);
  if (!issueKey) {
    return ok({ issueKey: null, found: false });
  }
  const record = await store.get(keyOf(issueKey));
  if (!record) {
    return ok({ issueKey, found: false });
  }
  return ok({
    issueKey,
    found: true,
    configurationId: record.configurationId,
    configurationName: record.configurationName,
    checksum: record.checksum,
    findingCodes: record.findingCodes ?? [],
    createdAt: record.createdAt,
    kind: record.kind ?? 'analysis'
  });
}

/** Lozenge for the issue context module. */
export async function issueStatus(payload, store) {
  const issueKey = safeKey(payload?.issueKey);
  const record = issueKey ? await store.get(keyOf(issueKey)) : undefined;
  if (!record) {
    return ok({
      status: {
        type: 'lozenge',
        value: { label: 'NO BUILD LINK', type: 'default' }
      }
    });
  }
  const findings = Array.isArray(record.findingCodes) ? record.findingCodes.length : 0;
  return ok({
    status: {
      type: 'lozenge',
      value: {
        label: findings > 0 ? `${findings} FINDINGS` : 'ANALYSED',
        type: findings > 0 ? 'warning' : 'success'
      }
    }
  });
}

/** Store a dossier link when an issue is created from a report. */
export async function linkIssue(request, store) {
  const payload = request?.payload ?? {};
  const issueKey = safeKey(payload.issueKey);
  if (!issueKey || !payload.configurationId) {
    throw new Error('A valid issueKey and configurationId are required.');
  }
  await store.set(keyOf(issueKey), {
    issueKey,
    configurationId: String(payload.configurationId).slice(0, 120),
    configurationName: String(payload.configurationName ?? '').slice(0, 160),
    checksum: String(payload.checksum ?? '').slice(0, 71),
    findingCodes: Array.isArray(payload.findingCodes) ? payload.findingCodes.slice(0, 12) : [],
    kind: payload.kind === 'simulation' ? 'simulation' : 'analysis',
    createdAt: new Date().toISOString()
  });
  return ok({ issueKey, linked: true });
}
