import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AnalysisReport } from '../../engine/diagnosticsEngine.ts';
import type { AircraftConfiguration } from '../../types/aerospace.ts';
import { JiraClient } from '../../jira/client.ts';
import { createJiraTransport } from '../../jira/transport.ts';
import type {
  Association,
  ForgeErrorCode,
  JiraContext,
  JiraIssueType,
  JiraResult,
  ReportLink
} from '../../jira/contracts.ts';
import type { CreatedInvestigation } from '../../jira/client.ts';
import { Badge } from '../ui/Badge';
import { Icon } from '../ui/Icon';

interface JiraViewProps {
  report: AnalysisReport;
  configuration: AircraftConfiguration;
  forgeConnected: boolean;
  hasSimulation: boolean;
}

interface JiraError {
  code: ForgeErrorCode;
  message: string;
}

/**
 * Live Jira workspace.
 *
 * All actions go through the Forge resolver via a typed transport. In standalone
 * preview the transport returns a controlled error — no projects, issues, or
 * statuses are invented. The deterministic report is passed by reference and
 * never modified; issue creation is a separate, explicit user action.
 */
export function JiraView({ report, configuration, forgeConnected, hasSimulation }: JiraViewProps) {
  const client = useMemo(() => new JiraClient(createJiraTransport(forgeConnected)), [forgeConnected]);
  const [context, setContext] = useState<JiraContext | null>(null);
  const [association, setAssociation] = useState<Association | null>(null);
  const [project, setProject] = useState('');
  const [issueTypes, setIssueTypes] = useState<JiraIssueType[]>([]);
  const [issueType, setIssueType] = useState('');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [links, setLinks] = useState<ReportLink[]>([]);
  const [linkIssueKey, setLinkIssueKey] = useState('');
  const [linkKind, setLinkKind] = useState<'analysis' | 'simulation'>('analysis');
  const [created, setCreated] = useState<CreatedInvestigation | null>(null);
  const [error, setError] = useState<JiraError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const configurationId = configuration.id;

  const loadLinks = useCallback(async () => {
    const result = await client.listLinks(configurationId);
    if (result.ok) {
      setLinks(result.value.links);
    }
    return result;
  }, [client, configurationId]);

  useEffect(() => {
    let active = true;
    setError(null);
    if (!forgeConnected) {
      setContext(null);
      setAssociation(null);
      setLinks([]);
      return;
    }

    const load = async () => {
      setBusy('connect');
      const [contextResult, associationResult, linksResult] = await Promise.all([
        client.getContext(),
        client.getAssociation(configurationId),
        client.listLinks(configurationId)
      ]);
      setBusy(null);
      if (!active) {
        return;
      }
      if (!contextResult.ok) {
        setError(contextResult.error);
        return;
      }
      setContext(contextResult.value);
      if (associationResult.ok && associationResult.value.association) {
        setAssociation(associationResult.value.association);
        setProject(associationResult.value.association.projectKey);
      } else if (contextResult.value.projects[0]) {
        setProject(contextResult.value.projects[0].key);
      }
      if (linksResult.ok) {
        setLinks(linksResult.value.links);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [client, configurationId, forgeConnected]);

  useEffect(() => {
    let active = true;
    if (!forgeConnected || !project) {
      setIssueTypes([]);
      setIssueType('');
      return;
    }
    const load = async () => {
      const result = await client.listIssueTypes(project);
      if (!active || !result.ok) {
        return;
      }
      const types = result.value.issueTypes;
      setIssueTypes(types);
      setIssueType((current) => types.some((type) => type.id === current) ? current : (types[0]?.id ?? ''));
    };
    void load();
    return () => {
      active = false;
    };
  }, [client, forgeConnected, project]);

  useEffect(() => {
    setSelectedCodes((current) =>
      current.filter((code) => report.diagnostics.some((item) => item.code === code))
    );
  }, [report]);

  const hasError = (result: JiraResult<unknown>): result is { ok: false; error: JiraError } =>
    !result.ok;

  const reportError = (result: { ok: false; error: JiraError }) => {
    setError(result.error);
  };

  const handleAssociate = async () => {
    setBusy('associate');
    const result = await client.associate(configurationId, project);
    setBusy(null);
    if (hasError(result)) {
      reportError(result);
      return;
    }
    setError(null);
    setAssociation({
      configurationId,
      projectKey: project,
      updatedAt: new Date().toISOString()
    });
    setNotice(`Configuration ${configurationId} is associated with project ${project}.`);
  };

  const toggleCode = (code: string) => {
    setSelectedCodes((current) =>
      current.includes(code) ? current.filter((entry) => entry !== code) : [...current, code]
    );
  };

  const handleCreate = async () => {
    if (!project || !issueType || selectedCodes.length === 0) {
      setError({ code: 'INVALID_INPUT', message: 'Choose a project, an issue type, and at least one finding.' });
      return;
    }
    setBusy('create');
    const result = await client.createInvestigation({
      configurationId,
      projectKey: project,
      issueTypeId: issueType,
      findingCodes: selectedCodes,
      report
    });
    setBusy(null);
    if (hasError(result)) {
      reportError(result);
      return;
    }
    setError(null);
    setCreated(result.value);
    setNotice(`Created ${result.value.issueKey}.`);
    await loadLinks();
  };

  const handleLink = async () => {
    if (linkIssueKey.trim().length === 0) {
      setError({ code: 'INVALID_INPUT', message: 'Enter a Jira issue key.' });
      return;
    }
    setBusy('link');
    const result = await client.linkReport({
      configurationId,
      issueKey: linkIssueKey.trim().toUpperCase(),
      kind: linkKind,
      report,
      ...(linkKind === 'simulation' && hasSimulation ? { simulationIncluded: true } : {})
    });
    setBusy(null);
    if (hasError(result)) {
      reportError(result);
      return;
    }
    setError(null);
    setNotice(`Linked report to ${result.value.issueKey}.`);
    setLinkIssueKey('');
    await loadLinks();
  };

  const handleRefreshIssue = async (key: string) => {
    setBusy(`refresh-${key}`);
    const result = await client.getIssue(key);
    setBusy(null);
    if (hasError(result)) {
      reportError(result);
      return;
    }
    setError(null);
    if (!result.value.found || !result.value.issue) {
      setError({ code: 'NOT_FOUND', message: `${key} is no longer visible to this user.` });
      return;
    }
    const fresh = result.value.issue;
    setLinks((current) =>
      current.map((link) => (link.issueKey === key ? { ...link, issue: fresh } : link))
    );
  };

  return (
    <section className="view-sheet" aria-labelledby="jira-view-title">
      <p className="view-sheet__kicker">Atlassian</p>
      <h1 className="view-sheet__title" id="jira-view-title">
        Engineering findings should leave the lab.
      </h1>
      <p className="view-sheet__lede">
        Associate this aircraft with a Jira project, turn deterministic findings into an
        investigation issue, and keep a traceable link back to the report. Jira access and
        permissions are enforced by Forge on the server.
      </p>

      <div className="analysis__summary">
        <span>
          Configuration <strong>{configurationId}</strong>
        </span>
        <span>
          Findings <strong>{report.diagnostics.length}</strong>
        </span>
        <span>
          Report <strong>{report.models.engineering}</strong>
        </span>
        <Badge tone={forgeConnected ? 'good' : 'quiet'}>
          {forgeConnected ? client.transport.label : 'Standalone preview'}
        </Badge>
      </div>

      {error ? (
        <div className="jira-error" role="alert" data-code={error.code}>
          <strong>{error.code}</strong>
          <span>{error.message}</span>
          {error.code === 'UNAUTHORIZED' || error.code === 'FORBIDDEN' ? (
            <span className="jira-note">
              FLL only requests the Jira permissions it needs. Grant access in Jira and retry.
            </span>
          ) : null}
        </div>
      ) : null}

      {notice ? (
        <p className="jira-notice" role="status">
          {notice}
        </p>
      ) : null}

      {!forgeConnected ? (
        <div className="jira-grid">
          <div className="jira-flow" aria-label="Jira workflow available in Forge">
            {[
              ['01', 'Associate a configuration', 'Bind this aircraft assembly to a Jira project.'],
              ['02', 'Run the model', 'Generate deterministic telemetry and evidence-backed findings.'],
              ['03', 'Create an investigation', 'Turn selected findings into a Jira issue with linked evidence.'],
              ['04', 'Keep the trail', 'Link reports and surface issue status where permissions allow.']
            ].map(([index, title, copy]) => (
              <div className="jira-step" key={index}>
                <span className="jira-step__index">{index}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="jira-card">
            <span className="jira-status">
              <span className="jira-status__dot" aria-hidden="true" />
              Not connected
            </span>
            <h2>Open FLL inside Jira.</h2>
            <p>
              The Jira workflows run through the Forge app inside an Atlassian site. In this
              standalone preview no projects, issues, or statuses are shown, because none were
              fetched.
            </p>
            <button type="button" className="button button--primary" disabled>
              <Icon name="link" size={14} />
              Connect a Jira project
            </button>
          </div>
        </div>
      ) : (
        <div className="jira-grid">
          <div className="jira-flow">
            <div className="jira-card">
              <span className="jira-status">
                <span className="jira-status__dot" aria-hidden="true" />
                {context ? 'Connected' : busy === 'connect' ? 'Connecting' : 'Unavailable'}
              </span>
              <h2>Project association</h2>
              {context ? (
                <>
                  <p>
                    Site: <strong>{context.site.baseUrl || 'Jira'}</strong>. Projects are listed only
                    where you have permission to browse them.
                  </p>
                  <label className="jira-field">
                    <span>Jira project</span>
                    <select
                      value={project}
                      onChange={(event) => setProject(event.target.value)}
                      disabled={busy !== null}
                    >
                      {context.projects.map((entry) => (
                        <option key={entry.key} value={entry.key}>
                          {entry.key} — {entry.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {context.projects.length === 0 ? (
                    <p className="jira-note">
                      No browsable projects were returned. Ask a Jira administrator for project
                      access.
                    </p>
                  ) : null}
                  <button
                    type="button"
                    className="button button--quiet"
                    onClick={() => void handleAssociate()}
                    disabled={!project || busy !== null}
                  >
                    <Icon name="link" size={14} />
                    {busy === 'associate' ? 'Associating…' : 'Associate configuration'}
                  </button>
                  {association ? (
                    <p className="jira-note">
                      Currently associated with <strong>{association.projectKey}</strong> (updated{' '}
                      {association.updatedAt}).
                    </p>
                  ) : null}
                </>
              ) : (
                <p>Connecting to Jira through Forge…</p>
              )}
            </div>

            <div className="jira-card">
              <h2>Create an investigation</h2>
              <p>
                Select the findings to include. The issue description is built from the report
                values; FLL does not generate engineering prose.
              </p>
              <label className="jira-field">
                <span>Issue type</span>
                <select
                  value={issueType}
                  onChange={(event) => setIssueType(event.target.value)}
                  disabled={busy !== null || issueTypes.length === 0}
                >
                  {issueTypes.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              </label>
              <ul className="jira-findings">
                {report.diagnostics.map((diagnostic) => (
                  <li key={`${diagnostic.code}-${diagnostic.title}`}>
                    <label>
                      <input
                        type="checkbox"
                        checked={selectedCodes.includes(diagnostic.code)}
                        onChange={() => toggleCode(diagnostic.code)}
                      />
                      <span>
                        <Badge tone={diagnostic.severity === 'info' ? 'info' : 'danger'}>
                          {diagnostic.code}
                        </Badge>{' '}
                        {diagnostic.title}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="button button--primary"
                onClick={() => void handleCreate()}
                disabled={!project || !issueType || selectedCodes.length === 0 || busy !== null}
              >
                <Icon name="plus" size={14} />
                {busy === 'create' ? 'Creating…' : 'Create investigation issue'}
              </button>
              {created ? (
                <p className="jira-note">
                  Created <strong>{created.issueKey}</strong> · checksum {created.checksum}
                </p>
              ) : null}
            </div>
          </div>

          <div className="jira-card">
            <h2>Release readiness</h2>
            <p>
              A finding is only closed when the evidence is shipped, not just merged. Check each
              gate before marking an investigation complete.
            </p>
            <ul className="release-checklist">
              <li><strong>Report checksum</strong> recorded on the issue</li>
              <li><strong>Flight test</strong> completed with telemetry</li>
              <li><strong>Suggested action</strong> applied or explicitly declined</li>
              <li><strong>Jev output</strong> labelled live or mock, never presented as engineering fact</li>
            </ul>
          </div>

          <div className="jira-card">
            <h2>Link a saved report</h2>
            <p>
              Add a labelled comment and a traceable checksum to an existing issue. FLL checks
              access to the issue again at the time of the link.
            </p>
            <div className="jira-field-row">
              <label className="jira-field">
                <span>Issue key</span>
                <input
                  value={linkIssueKey}
                  onChange={(event) => setLinkIssueKey(event.target.value)}
                  placeholder="ENG-123"
                  maxLength={30}
                />
              </label>
              <label className="jira-field">
                <span>Report type</span>
                <select
                  value={linkKind}
                  onChange={(event) => setLinkKind(event.target.value as 'analysis' | 'simulation')}
                >
                  <option value="analysis">Analysis</option>
                  <option value="simulation" disabled={!hasSimulation}>
                    Simulation (run a flight test first)
                  </option>
                </select>
              </label>
            </div>
            <button
              type="button"
              className="button button--quiet"
              onClick={() => void handleLink()}
              disabled={linkIssueKey.trim().length === 0 || busy !== null}
            >
              <Icon name="link" size={14} />
              {busy === 'link' ? 'Linking…' : 'Link report'}
            </button>

            <h3 className="jira-card__subtitle">Linked issues ({links.length})</h3>
            {links.length === 0 ? (
              <p className="jira-note">No reports have been linked to this configuration.</p>
            ) : (
              <ul className="jira-links">
                {links.map((link) => (
                  <li key={link.reportId}>
                    <div>
                      <strong>{link.issue.key}</strong> — {link.issue.summary}
                    </div>
                    <div className="jira-note">
                      {link.issue.status} · {link.kind} · {link.checksum.slice(0, 19)}…
                    </div>
                    <button
                      type="button"
                      className="button button--quiet"
                      onClick={() => void handleRefreshIssue(link.issueKey)}
                      disabled={busy !== null}
                    >
                      Refresh status
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
