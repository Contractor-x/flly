import { useEffect, useMemo, useState } from 'react';
import { INITIAL_AIRCRAFT, SEED_COMPONENTS } from './data/seedCatalogue';
import type {
  AircraftConfiguration,
  ComponentInstance,
  ComponentRecord
} from './types/aerospace';
import {
  calculateAircraftPerformance,
  type CalculationResult
} from './engine/engineeringEngine';
import {
  runDeterministicSimulation,
  type SimulationRunResult
} from './engine/simulationEngine';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { CataloguePanel } from './components/workspace/CataloguePanel';
import { ViewportStage } from './components/workspace/ViewportStage';
import { InspectorPanel } from './components/workspace/InspectorPanel';
import { AnalysisDock } from './components/workspace/AnalysisDock';
import { FlightView } from './components/views/FlightView';
import { DiagnosticsView } from './components/views/DiagnosticsView';
import { NotesView } from './components/views/NotesView';
import { JiraView } from './components/views/JiraView';
import type { ConnectionState, WorkspaceView } from './app/workspace';

function createInstanceId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `inst-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function centreOfGravity(components: ComponentInstance[]) {
  const totalMass = components.reduce((sum, component) => sum + component.mass.value, 0);
  const moment = components.reduce(
    (sum, component) => ({
      x: sum.x + component.mass.value * component.position.x,
      y: sum.y + component.mass.value * component.position.y,
      z: sum.z + component.mass.value * component.position.z
    }),
    { x: 0, y: 0, z: 0 }
  );

  return {
    x: { value: totalMass > 0 ? moment.x / totalMass : 0, unit: 'm' },
    y: { value: totalMass > 0 ? moment.y / totalMass : 0, unit: 'm' },
    z: { value: totalMass > 0 ? moment.z / totalMass : 0, unit: 'm' }
  };
}

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('assembly');
  const [aircraft, setAircraft] = useState<AircraftConfiguration>(INITIAL_AIRCRAFT);
  const [selectedComponentId, setSelectedComponentId] = useState<string>();
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>();
  const [simulationResult, setSimulationResult] = useState<SimulationRunResult | null>(null);
  const [connection, setConnection] = useState<ConnectionState>('connecting');

  const performance: CalculationResult = useMemo(
    () => calculateAircraftPerformance(aircraft),
    [aircraft]
  );

  const selectedInstance = aircraft.components.find(
    (component) => component.instanceId === selectedInstanceId
  );

  const selectedRecord = useMemo(() => {
    const componentId = selectedInstance?.componentId ?? selectedComponentId;
    return componentId
      ? SEED_COMPONENTS.find((component) => component.id === componentId)
      : undefined;
  }, [selectedComponentId, selectedInstance]);

  useEffect(() => {
    let active = true;

    async function connectToForge() {
      try {
        const { invoke } = await import('@forge/bridge');
        const response = await invoke<{ example: string }, string>('getText', {
          example: 'init'
        });
        if (active) {
          setConnection(response ? 'connected' : 'standalone');
        }
      } catch {
        if (active) {
          setConnection('standalone');
        }
      }
    }

    void connectToForge();

    return () => {
      active = false;
    };
  }, []);

  const applyComponents = (nextComponents: ComponentInstance[]) => {
    const totalMass = nextComponents.reduce(
      (sum, component) => sum + component.mass.value,
      0
    );

    setAircraft((current) => ({
      ...current,
      components: nextComponents,
      totalMass: { value: totalMass, unit: 'kg' },
      centreOfGravity: centreOfGravity(nextComponents),
      updatedAt: new Date().toISOString()
    }));
    setSimulationResult(null);
  };

  const handleAddComponent = (component: ComponentRecord) => {
    const instance: ComponentInstance = {
      instanceId: createInstanceId(),
      componentId: component.id,
      name: component.name,
      category: component.category,
      mass: component.mass,
      position: {
        x: Number(((Math.random() - 0.5) * 4).toFixed(2)),
        y: 0,
        z: Number(((Math.random() - 0.5) * 2).toFixed(2))
      },
      overrides: []
    };

    applyComponents([...aircraft.components, instance]);
    setSelectedComponentId(undefined);
    setSelectedInstanceId(instance.instanceId);
  };

  const handleRemoveInstance = (instanceId: string) => {
    applyComponents(
      aircraft.components.filter((component) => component.instanceId !== instanceId)
    );
    if (selectedInstanceId === instanceId) {
      setSelectedInstanceId(undefined);
    }
  };

  const handleSelectComponent = (component: ComponentRecord) => {
    setSelectedComponentId(component.id);
    setSelectedInstanceId(undefined);
  };

  const handleInspectInstance = (instanceId: string) => {
    setSelectedInstanceId(instanceId);
    setSelectedComponentId(undefined);
  };

  const handleRun = () => {
    if (aircraft.components.length === 0) {
      return;
    }
    setSimulationResult(runDeterministicSimulation(aircraft));
    setActiveView('flight');
  };

  const handleReset = () => {
    setAircraft({
      ...INITIAL_AIRCRAFT,
      components: INITIAL_AIRCRAFT.components.map((component) => ({
        ...component,
        mass: { ...component.mass },
        position: { ...component.position },
        overrides: component.overrides ? [...component.overrides] : []
      }))
    });
    setSelectedComponentId(undefined);
    setSelectedInstanceId(undefined);
    setSimulationResult(null);
    setActiveView('assembly');
  };

  const canRun = aircraft.components.length > 0;

  return (
    <div className="app">
      <Sidebar activeView={activeView} onNavigate={setActiveView} connection={connection} />

      <div className="shell">
        <TopBar
          name={aircraft.name}
          description={aircraft.description}
          componentCount={aircraft.components.length}
          totalMassLabel={`${aircraft.totalMass.value.toLocaleString()} ${aircraft.totalMass.unit}`}
          connection={connection}
          hasRun={simulationResult !== null}
          canRun={canRun}
          onReset={handleReset}
          onRun={handleRun}
        />

        {activeView === 'assembly' ? (
          <div className="workspace">
            <CataloguePanel
              components={SEED_COMPONENTS}
              selectedComponentId={selectedRecord?.id}
              onSelect={handleSelectComponent}
              onAdd={handleAddComponent}
            />

            <div className="center-column">
              <ViewportStage
                aircraft={aircraft}
                performance={performance}
                selectedInstanceId={selectedInstanceId}
                onSelectInstance={handleInspectInstance}
              />
              <AnalysisDock
                performance={performance}
                simulationResult={simulationResult}
                canRun={canRun}
                onRun={handleRun}
              />
            </div>

            <InspectorPanel
              aircraft={aircraft}
              performance={performance}
              selectedComponent={selectedRecord}
              selectedInstance={selectedInstance}
              onAddComponent={handleAddComponent}
              onRemoveInstance={handleRemoveInstance}
              onInspectInstance={handleInspectInstance}
            />
          </div>
        ) : activeView === 'flight' ? (
          <FlightView
            performance={performance}
            simulationResult={simulationResult}
            partCount={aircraft.components.length}
            canRun={canRun}
            onRun={handleRun}
          />
        ) : activeView === 'diagnostics' ? (
          <DiagnosticsView
            simulationResult={simulationResult}
            canRun={canRun}
            onRun={handleRun}
          />
        ) : activeView === 'notes' ? (
          <NotesView />
        ) : (
          <JiraView />
        )}
      </div>
    </div>
  );
}
