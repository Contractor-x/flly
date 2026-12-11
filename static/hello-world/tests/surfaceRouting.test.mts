import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveSurface,
  workspaceUrlForContext
} from '../src/app/surfaceRouting.ts';

test('unresolved context shows the loading shell, not the workspace', () => {
  assert.equal(resolveSurface(null), 'loading');
});

test('standalone preview (no Forge context) renders the workspace', () => {
  assert.equal(resolveSurface({}), 'workspace');
});

test('full-page modules render the workspace instead of a blank page', () => {
  // Regression: the old AtlassianModuleRouter returned null for these keys.
  assert.equal(resolveSurface({ moduleKey: 'flly-jira-global-page' }), 'workspace');
  assert.equal(
    resolveSurface({ moduleKey: 'flly-hello-world-global-full-page-custom-ui' }),
    'workspace'
  );
  assert.equal(
    resolveSurface({ extension: { type: 'jira:globalPage' } }),
    'workspace'
  );
  assert.equal(resolveSurface({ moduleKey: 'some-future-module' }), 'workspace');
});

test('small Atlassian surfaces route by moduleKey', () => {
  assert.equal(resolveSurface({ moduleKey: 'flly-dashboard-gadget' }), 'gadget');
  assert.equal(resolveSurface({ moduleKey: 'flly-issue-panel' }), 'issue-panel');
  assert.equal(resolveSurface({ moduleKey: 'flly-issue-context' }), 'issue-context');
  assert.equal(resolveSurface({ moduleKey: 'flly-project-page' }), 'project-page');
});

test('small Atlassian surfaces route by extension.type when moduleKey differs', () => {
  assert.equal(
    resolveSurface({ extension: { type: 'jira:dashboardGadget' } }),
    'gadget'
  );
  assert.equal(resolveSurface({ extension: { type: 'jira:issuePanel' } }), 'issue-panel');
  assert.equal(resolveSurface({ extension: { type: 'jira:projectPage' } }), 'project-page');
});

test('gadget edit entry point wins over the gadget view', () => {
  assert.equal(
    resolveSurface({
      moduleKey: 'flly-dashboard-gadget',
      extension: { type: 'jira:dashboardGadget', entryPoint: 'edit' }
    }),
    'gadget-edit'
  );
});

test('workspace URL is built from the context site and installation', () => {
  assert.equal(
    workspaceUrlForContext({
      siteUrl: 'https://example.atlassian.net/',
      installationId: 'abc-123'
    }),
    'https://example.atlassian.net/apps/full-page/abc-123/hello-world'
  );
  assert.equal(
    workspaceUrlForContext({ installationId: 'abc-123' }),
    undefined
  );
  assert.equal(
    workspaceUrlForContext({ installationId: 'abc-123' }, 'https://site.atlassian.net'),
    'https://site.atlassian.net/apps/full-page/abc-123/hello-world'
  );
  assert.equal(workspaceUrlForContext({ siteUrl: 'https://x.atlassian.net' }), undefined);
  assert.equal(workspaceUrlForContext(null), undefined);
});
