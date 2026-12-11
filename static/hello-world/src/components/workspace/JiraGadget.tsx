import { useState } from 'react';
import type { AircraftConfiguration } from '../../types/aerospace.ts';
import {
  workspaceUrlForContext,
  type ForgeSurfaceContext
} from '../../app/surfaceRouting.ts';
import { calculateAircraftPerformance } from '../../engine/engineeringEngine.ts';
import { SEED_CATALOGUE } from '../../data/seedCatalogue.ts';
import { Badge } from '../ui/Badge';

/**
 * Compact surfaces for the Jira dashboard gadget.
 *
 * The gadget iframe is small, so it deliberately shows only a summary and a
 * link to the full FLLY workspace. It never renders the 3D viewport.
 */

export function GadgetEdit() {
  const [message, setMessage] = useState('Choose the refresh interval for this gadget.');

  const submit = async () => {
    try {
      const { view } = await import('@forge/bridge');
      await view.submit({ refresh: 15 });
      setMessage('Saved. The gadget refreshes every 15 minutes.');
    } catch {
      setMessage('Could not save in this preview. Open FLLY inside Jira to configure the gadget.');
    }
  };

  return (
    <div className="jira-card gadget-card">
      <h2>FLLY gadget settings</h2>
      <p>{message}</p>
      <button type="button" className="button button--primary" onClick={() => void submit()}>
        Save refresh interval
      </button>
    </div>
  );
}

interface DashboardGadgetViewProps {
  aircraft: AircraftConfiguration;
  context?: ForgeSurfaceContext;
}

export function DashboardGadgetView({ aircraft, context }: DashboardGadgetViewProps) {
  const installUrl = workspaceUrlForContext(
    context,
    typeof window !== 'undefined' ? window.location.origin : undefined
  );

  const performance = calculateAircraftPerformance(aircraft, SEED_CATALOGUE);

  return (
    <div className="jira-card gadget-card">
      <span className="jira-status">
        <span className="jira-status__dot" aria-hidden="true" />
        aircraft build
      </span>
      <h2>{aircraft.name}</h2>
      <p>
        Revision {aircraft.version} · {aircraft.components.length} installed parts ·{' '}
        {Math.round(aircraft.totalMass.value).toLocaleString()} {aircraft.totalMass.unit}
      </p>
      <p>
        <Badge tone={performance.status === 'invalid' ? 'danger' : 'good'}>
          {performance.status === 'invalid' ? 'Configuration issues' : 'Configuration ready'}
        </Badge>
      </p>
      {installUrl ? (
        <a className="button button--primary" href={installUrl} target="_blank" rel="noreferrer">
          Open FLLY workspace
        </a>
      ) : (
        <p className="jira-note">Open FLLY inside Jira to use the full workspace.</p>
      )}
    </div>
  );
}
