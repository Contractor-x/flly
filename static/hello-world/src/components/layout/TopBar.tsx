import { Icon } from '../ui/Icon';
import type { ConnectionState } from '../../app/workspace';

interface TopBarProps {
  name: string;
  description: string;
  componentCount: number;
  totalMassLabel: string;
  connection: ConnectionState;
  hasRun: boolean;
  canRun: boolean;
  onReset: () => void;
  onRun: () => void;
}

const connectionLabel: Record<ConnectionState, string> = {
  connecting: 'Connecting to Forge',
  connected: 'Forge connected',
  standalone: 'Preview mode'
};

export function TopBar({
  name,
  description,
  componentCount,
  totalMassLabel,
  connection,
  hasRun,
  canRun,
  onReset,
  onRun
}: TopBarProps) {
  return (
    <header className="command-bar">
      <div>
        <p className="aircraft-kicker">
          Configuration 01 · {componentCount} {componentCount === 1 ? 'part' : 'parts'} ·{' '}
          {totalMassLabel}
        </p>
        <h1 className="aircraft-name">{name}</h1>
        <p className="aircraft-meta">{description}</p>
      </div>

      <div className="command-actions">
        <span className="connection" data-state={connection}>
          <span className="connection__dot" aria-hidden="true" />
          {connectionLabel[connection]}
        </span>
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
