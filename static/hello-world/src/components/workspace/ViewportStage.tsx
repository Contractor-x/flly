import { useMemo, useState } from 'react';
import type { CalculationResult } from '../../engine/engineeringEngine';
import type { AircraftConfiguration } from '../../types/aerospace';
import { formatScalar, scalarTitle, scalarUnit } from '../ui/display.ts';
import { Viewport3D } from '../../engine/scene/Viewport3D';
import { toViewportComponents } from '../../engine/scene/aircraftToViewport';
import { DEFAULT_VIEW_CONTROLS, type ClipAxis, type ViewControls } from '../../engine/scene/analysisOverlays.ts';
import type { SceneStatus } from '../../engine/scene/viewportContract';
import { Icon } from '../ui/Icon';

interface ViewportStageProps {
  aircraft: AircraftConfiguration;
  performance: CalculationResult;
  selectedInstanceId?: string;
  onSelectInstance: (instanceId: string) => void;
}

function statusMessage(status: SceneStatus | null): string {
  if (!status) {
    return 'Preparing the 3D scene.';
  }

  if (status.phase === 'empty') {
    return 'The 3D scene is empty.';
  }

  if (status.phase === 'loading') {
    return `Loading 3D geometry. ${status.settled} of ${status.withAsset} assets ready.`;
  }

  if (status.phase === 'partial') {
    return `3D scene ready. ${status.failed} asset failed to load, so fallback geometry is shown.`;
  }

  return `3D scene ready. ${status.total} components, ${status.withAsset} loaded from assets.`;
}

export function ViewportStage({
  aircraft,
  performance,
  selectedInstanceId,
  onSelectInstance
}: ViewportStageProps) {
  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [resetViewToken, setResetViewToken] = useState(0);
  const [cutaway, setCutaway] = useState(false);
  const [viewControls, setViewControls] = useState<ViewControls>(DEFAULT_VIEW_CONTROLS);
  const [sceneError, setSceneError] = useState<string | null>(null);
  const [sceneStatus, setSceneStatus] = useState<SceneStatus | null>(null);
  const isEmpty = aircraft.components.length === 0;
  const viewportComponents = useMemo(() => toViewportComponents(aircraft), [aircraft]);

  return (
    <section
      className="stage"
      aria-label="3D airframe viewport"
      data-scene-status={sceneStatus?.phase ?? 'loading'}
    >
      <div className="stage__atmosphere" aria-hidden="true" />
      <div className="stage__horizon" aria-hidden="true" />

      <div className="stage__viewport">
        <Viewport3D
          components={viewportComponents}
          selectedInstanceId={selectedInstanceId}
          showGrid={showGrid}
          showAxes={showAxes}
          resetViewToken={resetViewToken}
          cutaway={cutaway}
          viewControls={viewControls}
          onSelectInstance={onSelectInstance}
          onSceneError={setSceneError}
          onSceneStatus={setSceneStatus}
        />
      </div>

      <p className="sr-only" role="status">
        {statusMessage(sceneStatus)}
      </p>

      <div className="stage__chrome stage__top">
        <div>
          <p className="stage__eyebrow">
            Live assembly{cutaway ? ' · cutaway' : ''}{viewControls.clipAxis !== 'off' ? ` · section ${viewControls.clipAxis.toUpperCase()}` : ''}{viewControls.wireframe ? ' · wireframe' : ''}
          </p>
          <h2 className="stage__title">Airframe view</h2>
        </div>

        <div className="stage__tools" role="group" aria-label="Viewport controls">
          <button
            type="button"
            className="stage__tool"
            aria-pressed={showGrid}
            aria-label="Toggle ground grid"
            title="Toggle ground grid"
            onClick={() => setShowGrid((current) => !current)}
          >
            <Icon name="grid" size={15} />
          </button>
          <button
            type="button"
            className="stage__tool"
            aria-pressed={showAxes}
            aria-label="Toggle coordinate axes"
            title="Toggle coordinate axes"
            onClick={() => setShowAxes((current) => !current)}
          >
            <Icon name="axes" size={15} />
          </button>
          <button
            type="button"
            className="stage__tool"
            aria-pressed={cutaway}
            aria-label={cutaway ? 'Show exterior skin' : 'Show internal parts (cutaway)'}
            title={cutaway ? 'Show exterior skin' : 'Cutaway: make outer skin transparent'}
            onClick={() => setCutaway((current) => !current)}
          >
            <Icon name="info" size={15} />
          </button>
          <button
            type="button"
            className="stage__tool"
            aria-pressed={viewControls.clipAxis !== 'off'}
            aria-label="Cycle section clip plane"
            title="Section view: clip X / Y / Z / off"
            onClick={() => {
              const order: ClipAxis[] = ['off', 'x', 'y', 'z'];
              const next = order[(order.indexOf(viewControls.clipAxis) + 1) % order.length]!;
              setViewControls((current) => ({ ...current, clipAxis: next }));
            }}
          >
            <Icon name="grid" size={15} />
          </button>
          <button
            type="button"
            className="stage__tool"
            aria-pressed={viewControls.wireframe}
            aria-label="Toggle wireframe"
            title="Wireframe"
            onClick={() =>
              setViewControls((current) => ({ ...current, wireframe: !current.wireframe }))
            }
          >
            <Icon name="axes" size={15} />
          </button>
          <button
            type="button"
            className="stage__tool"
            aria-label="Reset camera"
            title="Reset camera"
            onClick={() => setResetViewToken((current) => current + 1)}
          >
            <Icon name="reset" size={15} />
          </button>
        </div>
      </div>

      {isEmpty ? (
        <div className="stage__empty">
          <div className="stage__empty-card">
            <h3>The airframe is empty</h3>
            <p>Add a part from the library to begin assembling this aircraft.</p>
          </div>
        </div>
      ) : null}

      {sceneError ? (
        <div className="stage__error" role="status">
          {sceneError}
        </div>
      ) : null}

      <div className="stage__chrome stage__hud">
        <div className="hud">
          <div className="hud__cell">
            <span className="hud__label">Mass</span>
            <span
              className="hud__value"
              title={scalarTitle(performance.mass.totalMassKg)}
            >
              {formatScalar(performance.mass.totalMassKg)} {scalarUnit(performance.mass.totalMassKg)}
            </span>
          </div>
          <div className="hud__cell">
            <span className="hud__label">Lift</span>
            <span
              className="hud__value"
              title={scalarTitle(performance.aerodynamics.liftN)}
            >
              {formatScalar(performance.aerodynamics.liftN)}{' '}
              {scalarUnit(performance.aerodynamics.liftN)}
            </span>
          </div>
          <div className="hud__cell">
            <span className="hud__label">Thrust</span>
            <span
              className="hud__value"
              title={scalarTitle(performance.propulsion.thrustN)}
            >
              {formatScalar(performance.propulsion.thrustN)}{' '}
              {scalarUnit(performance.propulsion.thrustN)}
            </span>
          </div>
          <div className="hud__cell">
            <span className="hud__label">CG x</span>
            <span
              className="hud__value"
              title={scalarTitle(performance.mass.centreOfGravityM.x)}
            >
              {formatScalar(performance.mass.centreOfGravityM.x, 2)}{' '}
              {scalarUnit(performance.mass.centreOfGravityM.x)}
            </span>
          </div>
        </div>

        <span className="stage__formula" aria-label="Lift equation">
          L = ½ρV²SC<sub>L</sub>
        </span>
      </div>
    </section>
  );
}
