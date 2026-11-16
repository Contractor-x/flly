import type { SimulationEvent } from '../../engine/simulationEngine';
import { Badge, type BadgeTone } from '../ui/Badge';

interface EventLogProps {
  events: SimulationEvent[];
  emptyMessage?: string;
}

const toneByKind: Record<SimulationEvent['kind'], BadgeTone> = {
  'state-change': 'quiet',
  milestone: 'good',
  warning: 'caution',
  failure: 'danger'
};

/**
 * Chronological record of simulator transitions and milestones.
 *
 * Events are emitted by the simulator at the transition, not inferred from
 * telemetry afterwards, so the log is part of the run's evidence.
 */
export function EventLog({
  events,
  emptyMessage = 'No simulation events were recorded.'
}: EventLogProps) {
  if (events.length === 0) {
    return (
      <div className="empty">
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ol className="event-log">
      {events.map((event, index) => (
        <li
          className="event"
          key={`${event.atSeconds}-${event.code}-${index}`}
          data-kind={event.kind}
        >
          <span className="event__time">{event.atSeconds.toFixed(1)} s</span>
          <Badge tone={toneByKind[event.kind]}>{event.kind}</Badge>
          <code className="event__code">{event.code}</code>
          <span className="event__message">
            {event.message}
            {event.from && event.to ? (
              <em>
                {' '}
                {event.from} → {event.to}
              </em>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
