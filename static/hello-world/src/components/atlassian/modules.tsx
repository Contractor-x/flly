import { useEffect, useState, type ReactNode } from 'react';
import { ForgeBridgeTransport } from '../../jira/index.ts';
import type { ForgeSurfaceContext } from '../../app/surfaceRouting.ts';
import { resolveSurface, workspaceUrlForContext } from '../../app/surfaceRouting.ts';
import { PARTS_CATALOGUE } from '../../data/realPartsCatalogue.ts';
import { Badge } from '../ui/Badge';
import { Icon } from '../ui/Icon';

/**
 * Atlassian-native surfaces rendered inside the one Custom UI bundle.
 *
 * App resolves `view.getContext()` once and passes it in as a prop. These
 * components must not fetch it again: re-fetching left the old router blank
 * (it returned null while its own copy of the context was unresolved, and
 * forever if that second call failed), and rendered the full workspace
 * inside small panels before swapping.
 */

type Context = ForgeSurfaceContext;

interface Dossier {
  issueKey: string;
  found: boolean;
  configurationId?: string;
  configurationName?: string;
  checksum?: string;
  findingCodes?: string[];
  createdAt?: string;
}

interface TeamworkContext {
  available: boolean;
  reason?: string;
  issue?: { key?: string; summary?: string; status?: string; dueAt?: string; webUrl?: string };
  who?: { assignee?: string | null; buildAuthors?: string[] };
  decided?: { comments?: Array<{ id: string; author: string; at: string; text: string }>; goals?: Array<{ name?: string; key?: string; url?: string }> };
  next?: string[];
  builds?: Array<{ name?: string; state?: string; url?: string }>;
}

function ModuleShell({
  title,
  wide = false,
  children
}: {
  title: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? 'module-shell module-shell--wide' : 'module-shell'}>
      <div className="module-shell__head">
        <span className="module-shell__mark">flly</span>
        <div>
          <p className="view-sheet__kicker">Atlassian module</p>
          <h2>{title}</h2>
        </div>
      </div>
      {children}
    </div>
  );
}

/** Jira issue panel: aircraft build dossier for the current issue. */
export function IssuePanelModule({ context }: { context: Context }) {
  const [dossier, setDossier] = useState<Dossier | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const issueKey = context?.extension?.issue?.key;
    if (!issueKey) return;
    let active = true;
    const transport = new ForgeBridgeTransport();
    const load = async () => {
      const result = await transport.invoke<Dossier>('fllyIssueDossier', { issueKey });
      if (!active) return;
      if (result.ok) setDossier(result.value);
      else setError(result.error.message);
    };
    void load();
    return () => {
      active = false;
    };
  }, [context?.extension?.issue?.key]);

  return (
    <ModuleShell title="FLLY build dossier">
      {error ? <div className="jira-error">{error}</div> : null}
      {context.extension?.issue?.key && !dossier && !error ? (
        <p className="jira-note">Loading issue context…</p>
      ) : dossier?.found ? (
        <div className="module-dossier">
          <div className="module-dossier__row">
            <span>Configuration</span>
            <strong>{dossier.configurationName ?? dossier.configurationId}</strong>
          </div>
          <div className="module-dossier__row">
            <span>Report checksum</span>
            <code>{dossier.checksum?.slice(0, 19)}…</code>
          </div>
          <div className="module-dossier__row">
            <span>Findings</span>
            <Badge tone={dossier.findingCodes && dossier.findingCodes.length > 0 ? 'caution' : 'good'}>
              {dossier.findingCodes?.length ?? 0}
            </Badge>
          </div>
          {dossier.findingCodes && dossier.findingCodes.length > 0 ? (
            <ul className="module-dossier__codes">
              {dossier.findingCodes.map((code) => (
                <li key={code}><Badge tone="quiet">{code}</Badge></li>
              ))}
            </ul>
          ) : null}
          <p className="jira-note">
            Linked by FLLY on {dossier.createdAt ? new Date(dossier.createdAt).toLocaleString() : 'an earlier run'}.
            No engineering value on this issue was produced by AI.
          </p>
        </div>
      ) : (
        <p className="jira-note">
          No FLLY report is linked to {context.extension?.issue?.key ?? 'this issue'}. Create an
          investigation from the FLLY workspace to link one.
        </p>
      )}
      <TeamworkSection issueKey={context.extension?.issue?.key} />
    </ModuleShell>
  );
}

/** Teamwork Graph context: who, decided, next. */
function TeamworkSection({ issueKey }: { issueKey?: string }) {
  const [graph, setGraph] = useState<TeamworkContext | null>(null);

  useEffect(() => {
    if (!issueKey) return;
    let active = true;
    const transport = new ForgeBridgeTransport();
    void transport.invoke<TeamworkContext>('fllyTeamworkContext', { issueKey }).then((result) => {
      if (active && result.ok) setGraph(result.value);
      else if (active) setGraph({ available: false, reason: result.ok ? undefined : result.error.message });
    });
    return () => {
      active = false;
    };
  }, [issueKey]);

  return (
    <section className="teamwork-section">
      <div className="teamwork-section__head">
        <div>
          <p className="view-sheet__kicker">Teamwork Graph</p>
          <h3>Who · Decided · Next</h3>
        </div>
        <Badge tone={graph?.available ? 'good' : 'quiet'}>
          {graph?.available ? 'Connected' : 'Unavailable'}
        </Badge>
      </div>
      {!graph?.available ? (
        <p className="jira-note">{graph?.reason ?? 'Teamwork Graph context is not available for this issue.'}</p>
      ) : (
        <div className="teamwork-section__grid">
          <div>
            <h4>Who</h4>
            <p>{graph.who?.assignee ? `Assignee: ${graph.who.assignee}` : 'No assignee in the graph.'}</p>
            {(graph.who?.buildAuthors ?? []).length > 0 ? (
              <p>Build authors: {graph.who?.buildAuthors?.join(', ')}</p>
            ) : null}
          </div>
          <div>
            <h4>Decided</h4>
            {(graph.decided?.comments ?? []).length > 0 ? (
              <ul className="report__list">
                {graph.decided?.comments?.slice(0, 3).map((item) => (
                  <li key={item.id}><strong>{item.author}</strong>: {item.text}</li>
                ))}
              </ul>
            ) : (
              <p className="jira-note">No decision comments found in the last 30 days.</p>
            )}
          </div>
          <div>
            <h4>Next</h4>
            {(graph.next ?? []).length > 0 ? (
              <ul className="report__list">
                {graph.next?.slice(0, 4).map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            ) : (
              <p className="jira-note">No follow-up items detected.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/** Jira issue context: compact lozenge-style surface. */
export function IssueContextModule({ context }: { context: Context }) {
  const issueKey = context?.extension?.issue?.key;
  const [status, setStatus] = useState<string>('NO BUILD LINK');

  useEffect(() => {
    if (!issueKey) return;
    let active = true;
    const transport = new ForgeBridgeTransport();
    void transport.invoke<{ status: { value: { label: string } } }>('fllyIssueStatus', { issueKey }).then(
      (result) => {
        if (active && result.ok) setStatus(result.value.status.value.label);
      }
    );
    return () => {
      active = false;
    };
  }, [issueKey]);

  return (
    <div className="module-context">
      <span className="module-context__dot" aria-hidden="true" />
      <div>
        <strong>{status}</strong>
        <span>FLLY build status</span>
      </div>
    </div>
  );
}

/** Jira project page: programme workspace with subpage routing. */
export function ProjectPageModule({
  context,
  workspaceUrl: workspaceUrlProp
}: {
  context: Context;
  workspaceUrl?: string;
}) {
  const project = context?.extension?.project;
  const workspaceUrl =
    workspaceUrlProp ??
    workspaceUrlForContext(
      context,
      typeof window !== 'undefined' ? window.location.origin : undefined
    );
  const [route, setRoute] = useState('build');

  useEffect(() => {
    const sync = () => {
      const hash = typeof window === 'undefined' ? '' : window.location.hash.replace('#', '');
      if (hash === 'build' || hash === 'parts') setRoute(hash);
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const choose = (next: 'build' | 'parts') => {
    setRoute(next);
    if (typeof window !== 'undefined') window.location.hash = next;
  };

  return (
    <ModuleShell title={`${project?.name ?? 'Aircraft'} programme`} wide>
      <div className="module-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={route === 'build'} onClick={() => choose('build')}>
          Build
        </button>
        <button type="button" role="tab" aria-selected={route === 'parts'} onClick={() => choose('parts')}>
          Parts
        </button>
      </div>
      {route === 'build' ? (
        <div className="module-body">
          <p className="view-sheet__lede">
            Project <strong>{project?.key ?? '—'}</strong>. Open the FLLY workspace to assemble an
            airframe, run a flight test, and send findings back to Jira.
          </p>
          {workspaceUrl ? (
            <a className="button button--primary" href={workspaceUrl} target="_blank" rel="noreferrer">
              <Icon name="assembly" size={14} /> Open FLLY workspace
            </a>
          ) : (
            <p className="jira-note">Open FLLY from the Apps menu to use the full workspace.</p>
          )}
        </div>
      ) : (
        <div className="module-body">
          <p className="view-sheet__lede">
            Parts in this programme are tracked as Jira issues. Use the FLLY parts library to
            choose real-aircraft sections, then link them here.
          </p>
          {workspaceUrl ? (
            <a className="button button--quiet" href={`${workspaceUrl}#assembly`} target="_blank" rel="noreferrer">
              <Icon name="search" size={14} /> Browse {PARTS_CATALOGUE.length.toLocaleString()} parts
            </a>
          ) : (
            <p className="jira-note">Open FLLY from the Apps menu to browse the parts library.</p>
          )}
        </div>
      )}
    </ModuleShell>
  );
}

/**
 * Route a rendered Custom UI instance to the right module surface.
 * Kept for callers that already hold the Forge context; anything that is
 * not a small surface renders `fallback` (the workspace) instead of null.
 */
export function AtlassianModuleRouter({
  context,
  fallback = null,
  workspaceUrl
}: {
  context: Context;
  fallback?: ReactNode;
  workspaceUrl?: string;
}) {
  const surface = resolveSurface(context);
  if (surface === 'issue-panel') return <IssuePanelModule context={context} />;
  if (surface === 'issue-context') return <IssueContextModule context={context} />;
  if (surface === 'project-page')
    return <ProjectPageModule context={context} workspaceUrl={workspaceUrl} />;
  return <>{fallback}</>;
}
