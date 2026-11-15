import { Icon } from '../ui/Icon';
import type { ConnectionState } from '../../app/workspace';

interface TopBarProps {
  name: string;
  description: string;
  version: number;
  componentCount: number;
  totalMassLabel: string;
  connection: ConnectionState;
  errors: number;
  warnings: number;
  draft: boolean;
  hasRun: boolean;
  canRun: boolean;
  onOpenConfigurations: () => void;
  onReset: () => void;
  onRun: () => void;
}

const connectionLabel: Record<ConnectionState, string> = {
  connecting: 'Connecting to Forge',
  connected: 'Forge connected',
  standalone: 'Preview mode'
};

function healthLabel(errors: number, warnings: number): string {
  if (errors > 0) {
    return `${errors} ${errors === 1 ? 'error' : 'errors'}`;
  }

  if (warnings > 0) {
    return `${warnings} ${warnings === 1 ? 'warning' : 'warnings'}`;
  }

  return 'Compatible';
}

export function TopBar({
  name,
  description,
  version,
  componentCount,
  totalMassLabel,
  connection,
  errors,
  warnings,
  draft,
  hasRun,
  canRun,
  onOpenConfigurations,
  onReset,
  onRun
}: TopBarProps) {
  const healthState = errors > 0 ? 'error' : warnings > 0 ? 'warning' : 'good';

  return (
    <header className="command-bar">
      <div>
        <p className="aircraft-kicker">
          Revision {version} · {componentCount} {componentCount === 1 ? 'part' : 'parts'} ·{' '}
          {totalMassLabel}
          {draft ? ' · unsaved changes' : ''}
        </p>
        <h1 className="aircraft-name">{name}</h1>
        <p className="aircraft-meta">{description}</p>
      </div>

      <div className="command-actions">
        <span className="connection" data-state={connection}>
          <span className="connection__dot" aria-hidden="true" />
          {connectionLabel[connection]}
        </span>
        <span
          className="health"
          data-state={healthState}
          title="Compatibility checks for the current configuration"
        >
          <span className="health__dot" aria-hidden="true" />
          {healthLabel(errors, warnings)}
        </span>
        <button type="button" className="button button--ghost" onClick={onOpenConfigurations}>
          <Icon name="save" size={15} />
          Configurations
        </button>
        <button type="button" className="button button--ghost" onClick={onReset}>
          <Icon name="reset" size={15} />
          Reset
        </button>
        <button type="button" className="button button--primary" onClick={onRun} disabled={!canRun}>
          <Icon name="play" size={15} />
          {hasRun ? 'Run again' : 'Run flight test'}
        </button>
      </div>
    </header>
  );
}
