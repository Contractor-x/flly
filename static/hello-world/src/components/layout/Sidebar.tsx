import { Icon } from '../ui/Icon';
import { NAV_ITEMS, type ConnectionState, type WorkspaceView } from '../../app/workspace';

interface SidebarProps {
  activeView: WorkspaceView;
  onNavigate: (view: WorkspaceView) => void;
  connection: ConnectionState;
}

export function Sidebar({ activeView, onNavigate, connection }: SidebarProps) {
  return (
    <aside className="rail" aria-label="FLLY workspace">
      <div className="brand">
        <span className="brand__word">
          flly<span className="brand__dot">.</span>
        </span>
        <span className="brand__tagline">Flight lab</span>
      </div>

      <nav className="rail-nav" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="rail-nav__item"
            aria-current={activeView === item.id ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="rail-foot">
        <span className="rail-status" data-state={connection}>
          <span className="rail-status__dot" aria-hidden="true" />
          {connection === 'connected'
            ? 'Forge bridge'
            : connection === 'connecting'
              ? 'Connecting'
              : 'Standalone'}
        </span>
        <p className="rail-foot__note">Alpha build</p>
      </div>
    </aside>
  );
}
