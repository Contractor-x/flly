import type { IconName } from '../components/ui/Icon';

export type WorkspaceView = 'assembly' | 'flight' | 'diagnostics' | 'notes' | 'jira';

export type ConnectionState = 'connecting' | 'connected' | 'standalone';

export interface NavItem {
  id: WorkspaceView;
  label: string;
  icon: IconName;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'assembly', label: 'Assembly', icon: 'assembly' },
  { id: 'flight', label: 'Flight test', icon: 'flight' },
  { id: 'diagnostics', label: 'Diagnostics', icon: 'diagnostics' },
  { id: 'notes', label: 'Field notes', icon: 'notes' },
  { id: 'jira', label: 'Jira', icon: 'jira' }
];

export function viewLabel(view: WorkspaceView): string {
  return NAV_ITEMS.find((item) => item.id === view)?.label ?? 'Assembly';
}
