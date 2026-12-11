/**
 * Which surface of the single Custom UI bundle Forge is rendering.
 *
 * One resource (`main`) backs every module in manifest.yml, so the bundle has
 * to decide from `view.getContext()` whether it is the full workspace, a
 * dashboard gadget, an issue panel/context lozenge, or a project page.
 *
 * Routing rules (order matters):
 * - `null` context means "not resolved yet" -> loading shell, never the
 *   workspace (rendering the 100vh workspace inside an issue panel first and
 *   swapping later is the flash/clip seen on Atlassian pages).
 * - Gadget *edit* is signalled by `extension.entryPoint === 'edit'` and must
 *   win over the gadget view.
 * - `moduleKey` is always present in a Forge context (see FullContext in
 *   @forge/bridge types), so unknown/other module keys must fall back to the
 *   workspace. The previous router returned `null` for anything it did not
 *   recognise, which blanked the jira:globalPage and global:fullPage modules
 *   (`flly-jira-global-page`, `flly-hello-world-global-full-page-custom-ui`).
 */
export type Surface =
  | 'loading'
  | 'workspace'
  | 'gadget'
  | 'gadget-edit'
  | 'issue-panel'
  | 'issue-context'
  | 'project-page';

export interface ForgeSurfaceContext {
  moduleKey?: string;
  siteUrl?: string;
  localId?: string;
  installationId?: string;
  extension?: {
    type?: string;
    entryPoint?: string;
    issue?: { key?: string; id?: string };
    project?: { key?: string; name?: string; id?: string };
    [key: string]: unknown;
  };
}

const MODULE_TYPE_SURFACES: Record<string, Surface> = {
  'jira:dashboardGadget': 'gadget',
  'jira:issuePanel': 'issue-panel',
  'jira:issueContext': 'issue-context',
  'jira:projectPage': 'project-page'
};

const MODULE_KEY_SURFACES: Array<[string, Surface]> = [
  ['dashboard-gadget', 'gadget'],
  ['issue-panel', 'issue-panel'],
  ['issue-context', 'issue-context'],
  ['project-page', 'project-page']
];

export function resolveSurface(context: ForgeSurfaceContext | null): Surface {
  if (context === null) {
    return 'loading';
  }

  if (context.extension?.entryPoint === 'edit') {
    return 'gadget-edit';
  }

  const moduleKey = context.moduleKey ?? '';
  for (const [fragment, surface] of MODULE_KEY_SURFACES) {
    if (moduleKey.includes(fragment)) {
      return surface;
    }
  }

  const type = context.extension?.type;
  if (type && MODULE_TYPE_SURFACES[type]) {
    return MODULE_TYPE_SURFACES[type];
  }

  // jira:globalPage, global:fullPage, and standalone preview (empty context)
  // all render the full workspace.
  return 'workspace';
}

/**
 * Absolute URL of the full-page workspace for links from small surfaces
 * (gadget, project page). Returns undefined when the installation id is not
 * in the context, so callers can hide the link instead of rendering a 404
 * such as the old hard-coded `/jira/apps/flly`.
 */
export function workspaceUrlForContext(
  context: ForgeSurfaceContext | null | undefined,
  fallbackOrigin?: string
): string | undefined {
  const installationId = context?.installationId;
  if (!installationId) {
    return undefined;
  }
  const origin = (context?.siteUrl ?? fallbackOrigin)?.replace(/\/$/, '');
  if (!origin) {
    return undefined;
  }
  return `${origin}/apps/full-page/${installationId}/hello-world`;
}
