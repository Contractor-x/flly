import { useEffect, useMemo, useRef, useState } from 'react';
import { PARTS_CATALOGUE, createInitialAircraft } from './data/realPartsCatalogue';
import { buildAircraftPreset } from './data/aircraftPresets.ts';
import { ForgeBridgeAiTransport } from './ai/transport.ts';
import { JiraClient, ForgeBridgeTransport } from './jira/index.ts';
import type {
  AircraftConfiguration,
  CatalogueRecord,
  ComponentInstance
} from './types/aerospace';
import {
  calculateAircraftPerformance,
  type CalculationResult
} from './engine/engineeringEngine';
import {
  runDeterministicSimulation,
  type SimulationRunResult,
  type SimulationOptions
} from './engine/simulationEngine';
import {
  buildAnalysisReport,
  serializeAnalysisReport,
  type AnalysisReport
} from './engine/diagnosticsEngine';
import {
  addComponent,
  removeComponentWithReport,
  replaceInstance
} from './domain/configuration';
import { checkCompatibility } from './domain/compatibility';
import { applyOverride, removeOverride, type OverrideValue } from './domain/overrides';
import {
  deleteConfiguration,
  listSavedConfigurations,
  loadConfiguration,
  parseConfiguration,
  saveConfiguration,
  serializeConfiguration,
  type SavedConfigurationSummary,
  type StorageLike
} from './domain/serialization';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { CataloguePanel } from './components/workspace/CataloguePanel';
import { ViewportStage } from './components/workspace/ViewportStage';
import { InspectorPanel } from './components/workspace/InspectorPanel';
import { AnalysisDock } from './components/workspace/AnalysisDock';
import { ConfigurationDialog } from './components/workspace/ConfigurationDialog';
import { FlightView } from './components/views/FlightView';
import { DiagnosticsView } from './components/views/DiagnosticsView';
import { NotesView } from './components/views/NotesView';
import { JiraView } from './components/views/JiraView';
import { DashboardGadgetView, GadgetEdit } from './components/workspace/JiraGadget.tsx';
import {
  IssueContextModule,
  IssuePanelModule,
  ProjectPageModule
} from './components/atlassian/modules.tsx';
import type { ConnectionState, WorkspaceView } from './app/workspace';
import {
  resolveSurface,
  workspaceUrlForContext,
  type ForgeSurfaceContext
} from './app/surfaceRouting.ts';

interface Notice {
  id: number;
  text: string;
}

function createInstanceId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `inst-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Browser storage is probed rather than assumed: private windows and embedded
 * frames can expose localStorage and still refuse writes.
 */
function browserStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') {
      return null;
    }

    const storage = window.localStorage;
    const probe = '__flly_storage_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export default function App() {
  const storage = useMemo(browserStorage, []);
  const [activeView, setActiveView] = useState<WorkspaceView>(() => {
    const hash = typeof window === 'undefined' ? '' : window.location.hash.replace('#', '');
    const views: WorkspaceView[] = ['assembly', 'flight', 'diagnostics', 'notes', 'jira'];
    return views.includes(hash as WorkspaceView) ? (hash as WorkspaceView) : 'assembly';
  });
  const [aircraft, setAircraft] = useState<AircraftConfiguration>(() => createInitialAircraft());
  const [selectedComponentId, setSelectedComponentId] = useState<string>();
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>();
  const [simulationResult, setSimulationResult] = useState<SimulationRunResult | null>(null);
  const [simOptions, setSimOptions] = useState<Partial<SimulationOptions>>({});
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  // null = Forge context not resolved yet. Resolved once here and passed to
  // the module surfaces; they must not each call view.getContext() again.
  const [forgeContext, setForgeContext] = useState<ForgeSurfaceContext | null>(null);
  const forgeAiTransport = useMemo(() => new ForgeBridgeAiTransport(), []);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saved, setSaved] = useState<SavedConfigurationSummary[]>(() =>
    storage ? listSavedConfigurations(storage) : []
  );
  const [savedAt, setSavedAt] = useState<string>();
  const [draft, setDraft] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeId = useRef(0);

  const showNotice = (text: string) => {
    noticeId.current += 1;
    setNotice({ id: noticeId.current, text });
  };

  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(() => setNotice(null), 6500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const performance: CalculationResult = useMemo(
    () => calculateAircraftPerformance(aircraft, PARTS_CATALOGUE),
    [aircraft]
  );

  const compatibility = useMemo(
    () => checkCompatibility(aircraft, PARTS_CATALOGUE),
    [aircraft]
  );

  const analysisReport: AnalysisReport = useMemo(
    () =>
      buildAnalysisReport({
        configuration: aircraft,
        catalogue: PARTS_CATALOGUE,
        performance,
        compatibility,
        simulation: simulationResult ?? undefined
      }),
    [aircraft, performance, compatibility, simulationResult]
  );

  const selectedInstance = aircraft.components.find(
    (component) => component.instanceId === selectedInstanceId
  );

  const selectedRecord = useMemo(() => {
    const componentId = selectedInstance?.componentId ?? selectedComponentId;
    return componentId
      ? PARTS_CATALOGUE.find((component) => component.id === componentId)
      : undefined;
  }, [selectedComponentId, selectedInstance]);

  useEffect(() => {
    let active = true;

    async function connectToForge() {
      try {
        const { invoke, view } = await import('@forge/bridge');
        // Outside Forge this throws synchronously (no __bridge), so standalone
        // preview reaches the catch below immediately. Inside Forge, fall back
        // to the workspace if the host never answers, rather than hanging.
        const context = (await Promise.race([
          view.getContext(),
          new Promise<ForgeSurfaceContext>((resolve) =>
            window.setTimeout(() => resolve({}), 4000)
          )
        ])) as ForgeSurfaceContext;
        if (active) {
          setForgeContext(context ?? {});
        }
        const raw = await invoke('fllyJiraGetContext', { limit: 5 });
        // Bridge may wrap the resolver body with rate-limit metadata.
        const wrapper = raw as unknown as {
          body?: { contractVersion?: number; data?: unknown };
          contractVersion?: number;
          data?: unknown;
        };
        const envelope = wrapper.body ?? wrapper;
        if (active) {
          setConnection(
            envelope.contractVersion === 1 && envelope.data ? 'connected' : 'standalone'
          );
        }
      } catch {
        if (active) {
          // No Forge bridge: standalone preview. getContext is the surface
          // source of truth, so a failed invoke alone must not blank a
          // surface that already resolved (handled above by only reaching
          // here when getContext itself failed before setForgeContext).
          setForgeContext((current) => current ?? {});
          setConnection('standalone');
        }
      }
    }

    void connectToForge();

    return () => {
      active = false;
    };
  }, []);

  const commit = (next: AircraftConfiguration) => {
    setAircraft(next);
    setSimulationResult(null);
    setDraft(true);
  };

  const handleAddComponent = (component: CatalogueRecord) => {
    // One part per structural section. Selecting another wing, engine, gear set,
    // tail, cockpit or avionics bay replaces the installed part so airframes can
    // be mixed directly from the real-aircraft catalogue.
    const existing = aircraft.components.find(
      (entry) => entry.category === component.category
    );
    let base = aircraft;
    let replacedName: string | undefined;

    if (existing) {
      base = removeComponentWithReport(aircraft, existing.instanceId).configuration;
      replacedName = existing.name;
      if (component.category === 'fuselage') {
        showNotice(
          'Replacing the fuselage removes its attached parts. Add them again from the library.'
        );
      }
    }

    const result = addComponent({
      configuration: base,
      record: component,
      catalogue: PARTS_CATALOGUE,
      instanceId: createInstanceId()
    });

    commit(result.configuration);
    setSelectedComponentId(undefined);
    setSelectedInstanceId(result.instance.instanceId);
    showNotice(
      result.warning ??
        (replacedName
          ? `${component.name} installed in place of ${replacedName}.`
          : `${component.name} added to revision ${result.configuration.version}.`)
    );
  };

  const handleRemoveInstance = (instanceId: string) => {
    const target = aircraft.components.find(
      (component) => component.instanceId === instanceId
    );
    const { configuration, removed } = removeComponentWithReport(aircraft, instanceId);

    commit(configuration);
    if (
      selectedInstanceId &&
      removed.some((component) => component.instanceId === selectedInstanceId)
    ) {
      setSelectedInstanceId(undefined);
      setSelectedComponentId(undefined);
    }

    const attached = removed.length - 1;
    showNotice(
      attached > 0
        ? `${target?.name ?? 'Part'} removed with ${attached} attached ${
            attached === 1 ? 'part' : 'parts'
          }.`
        : `${target?.name ?? 'Part'} removed.`
    );
  };

  const handleApplyOverride = (
    instanceId: string,
    parameter: string,
    value: OverrideValue,
    reason: string
  ): string | undefined => {
    const instance = aircraft.components.find(
      (component) => component.instanceId === instanceId
    );
    const record = instance
      ? PARTS_CATALOGUE.find((entry) => entry.id === instance.componentId)
      : undefined;

    if (!instance || !record) {
      return 'The part or its catalogue record is unavailable.';
    }

    const result = applyOverride({ instance, record, parameter, value, reason });
    if (!result.ok) {
      return result.error;
    }

    commit(replaceInstance(aircraft, result.instance));
    showNotice(`Override recorded for ${parameter}. The catalogue record is unchanged.`);
    return undefined;
  };

  const handleRemoveOverride = (instanceId: string, parameter: string) => {
    const instance: ComponentInstance | undefined = aircraft.components.find(
      (component) => component.instanceId === instanceId
    );
    const record = instance
      ? PARTS_CATALOGUE.find((entry) => entry.id === instance.componentId)
      : undefined;

    if (!instance) {
      return;
    }

    commit(replaceInstance(aircraft, removeOverride(instance, parameter, record)));
    showNotice('Override removed. The catalogue value is restored.');
  };

  const handleSelectComponent = (component: CatalogueRecord) => {
    setSelectedComponentId(component.id);
    setSelectedInstanceId(undefined);
  };

  const handleInspectInstance = (instanceId: string) => {
    setSelectedInstanceId(instanceId);
    setSelectedComponentId(undefined);
  };

  const handleShowAircraft = () => {
    setSelectedInstanceId(undefined);
    setSelectedComponentId(undefined);
  };

  const canRun = aircraft.components.length > 0;

  const handleRun = () => {
    if (!canRun) {
      return;
    }
    setSimulationResult(runDeterministicSimulation(aircraft, PARTS_CATALOGUE, simOptions));
    setActiveView('flight');
  };

  const handleExportReport = () => {
    const text = serializeAnalysisReport(analysisReport);
    const slug = analysisReport.configuration.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const fileName = `flly-analysis-${slug || 'configuration'}-r${analysisReport.configuration.revision}.json`;

    if (typeof document === 'undefined') {
      return;
    }

    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
    showNotice(`Exported ${fileName}.`);
  };

  const handleCreateIssueFromFlight = async () => {
    if (connection !== 'connected') {
      showNotice('Open FLL inside Jira to create an issue from this report.');
      return;
    }
    const client = new JiraClient(new ForgeBridgeTransport());
    const association = await client.getAssociation(aircraft.id);
    if (!association.ok || !association.value.association) {
      showNotice('Associate this configuration with a Jira project in the Jira view first.');
      return;
    }
    const types = await client.listIssueTypes(association.value.association.projectKey);
    const issueType = types.ok ? types.value.issueTypes[0] : undefined;
    if (!issueType) {
      showNotice('No issue type is available in the associated Jira project.');
      return;
    }
    const result = await client.createInvestigation({
      configurationId: aircraft.id,
      projectKey: association.value.association.projectKey,
      issueTypeId: issueType.id,
      findingCodes: analysisReport.diagnostics.map((item: { code: string }) => item.code),
      report: analysisReport
    });
    if (result.ok) {
      showNotice(`Created Jira issue ${result.value.issueKey} from this flight test.`);
    } else {
      showNotice(`Jira issue could not be created: ${result.error.message}`);
    }
  };

  const handleLoadPreset = (id: string) => {
    const preset = buildAircraftPreset(id);
    if (!preset) {
      showNotice('That reference aircraft is not available.');
      return;
    }
    setAircraft(preset);
    setSimulationResult(null);
    setSelectedComponentId(undefined);
    setSelectedInstanceId(undefined);
    setDialogOpen(false);
    setDraft(false);
    showNotice(`${preset.name} loaded. Mix any section from the parts library.`);
  };

  const handleReset = () => {
    setAircraft(createInitialAircraft());
    setSelectedComponentId(undefined);
    setSelectedInstanceId(undefined);
    setSimulationResult(null);
    setActiveView('assembly');
    setDraft(false);
    setSavedAt(undefined);
    setDialogOpen(false);
    showNotice('Reset to the baseline configuration.');
  };

  const handleSave = () => {
    if (!storage) {
      showNotice('Browser storage is unavailable. Export JSON instead.');
      return;
    }

    const result = saveConfiguration(storage, aircraft);
    if (!result.ok) {
      showNotice(result.error);
      return;
    }

    setSaved(listSavedConfigurations(storage));
    setSavedAt(result.summary.savedAt);
    setDraft(false);
    showNotice(`Saved revision ${result.summary.version} in this browser.`);
  };

  const handleLoad = (id: string) => {
    if (!storage) {
      return;
    }

    const result = loadConfiguration(storage, id);
    if (!result.ok) {
      showNotice(result.errors[0]);
      return;
    }

    setAircraft(result.configuration);
    setSavedAt(saved.find((entry) => entry.id === id)?.savedAt);
    setDraft(false);
    setSelectedComponentId(undefined);
    setSelectedInstanceId(undefined);
    setSimulationResult(null);
    setDialogOpen(false);
    showNotice(
      result.warnings[0] ??
        `Loaded ${result.configuration.name} revision ${result.configuration.version}.`
    );
  };

  const handleDeleteSaved = (id: string) => {
    if (!storage) {
      return;
    }

    const deleted = deleteConfiguration(storage, id);
    setSaved(listSavedConfigurations(storage));
    showNotice(deleted ? 'Saved revision deleted.' : 'The saved revision could not be deleted.');
  };

  const handleExport = () => {
    const blob = new Blob([serializeConfiguration(aircraft)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${aircraft.id}-revision-${aircraft.version}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    showNotice('Configuration exported as JSON.');
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const result = parseConfiguration(text);

      if (!result.ok) {
        showNotice(`Import failed: ${result.errors[0]}`);
        return;
      }

      setAircraft(result.configuration);
      setDraft(true);
      setSavedAt(undefined);
      setSelectedComponentId(undefined);
      setSelectedInstanceId(undefined);
      setSimulationResult(null);
      setDialogOpen(false);
      showNotice(
        result.warnings[0] ??
          `Imported ${result.configuration.name} revision ${result.configuration.version}. Save it to keep a browser copy.`
      );
    } catch {
      showNotice('The selected file could not be read.');
    }
  };

  // One Custom UI bundle backs every module in manifest.yml. Route on the
  // single resolved Forge context; unknown/full-page modules fall back to
  // the workspace in resolveSurface and must never render blank.
  const surface = resolveSurface(forgeContext);
  if (surface === 'loading') {
    return (
      <div className="forge-loading" role="status" aria-live="polite">
        <span className="forge-loading__mark">flly.</span>
        <span>Loading FLLY…</span>
      </div>
    );
  }

  if (surface === 'gadget-edit') {
    return <GadgetEdit />;
  }

  const resolvedContext = forgeContext ?? {};

  if (surface === 'gadget') {
    return <DashboardGadgetView aircraft={aircraft} context={resolvedContext} />;
  }

  if (surface === 'issue-panel') {
    return <IssuePanelModule context={resolvedContext} />;
  }

  if (surface === 'issue-context') {
    return <IssueContextModule context={resolvedContext} />;
  }

  if (surface === 'project-page') {
    return (
      <ProjectPageModule
        context={resolvedContext}
        workspaceUrl={workspaceUrlForContext(
          resolvedContext,
          typeof window !== 'undefined' ? window.location.origin : undefined
        )}
      />
    );
  }

  return (
    <div className="app">
      <Sidebar activeView={activeView} onNavigate={setActiveView} connection={connection} />

      <div className={activeView === 'assembly' ? 'shell shell--workspace' : 'shell'}>
        <TopBar
          name={aircraft.name}
          description={aircraft.description}
          version={aircraft.version}
          componentCount={aircraft.components.length}
          totalMassLabel={`${aircraft.totalMass.value.toLocaleString()} ${aircraft.totalMass.unit}`}
          connection={connection}
          errors={compatibility.errors}
          warnings={compatibility.warnings}
          draft={draft}
          hasRun={simulationResult !== null}
          canRun={canRun}
          onOpenConfigurations={() => setDialogOpen(true)}
          onReset={handleReset}
          onRun={handleRun}
        />

        {activeView === 'assembly' ? (
          <div className="workspace">
            <CataloguePanel
              components={PARTS_CATALOGUE}
              selectedComponentId={selectedRecord?.id}
              onSelect={handleSelectComponent}
              onAdd={handleAddComponent}
            />

            <ViewportStage
              aircraft={aircraft}
              performance={performance}
              selectedInstanceId={selectedInstanceId}
              onSelectInstance={handleInspectInstance}
            />

            <InspectorPanel
              aircraft={aircraft}
              performance={performance}
              catalogue={PARTS_CATALOGUE}
              compatibility={compatibility}
              selectedComponent={selectedRecord}
              selectedInstance={selectedInstance}
              onAddComponent={handleAddComponent}
              onRemoveInstance={handleRemoveInstance}
              onInspectInstance={handleInspectInstance}
              onShowAircraft={handleShowAircraft}
              onApplyOverride={handleApplyOverride}
              onRemoveOverride={handleRemoveOverride}
            />

            <AnalysisDock
              performance={performance}
              simulationResult={simulationResult}
              report={analysisReport}
              canRun={canRun}
              onRun={handleRun}
              onExportReport={handleExportReport}
            />
          </div>
        ) : activeView === 'flight' ? (
          <FlightView
            performance={performance}
            simulationResult={simulationResult}
            report={analysisReport}
            aircraft={aircraft}
            partCount={aircraft.components.length}
            options={simOptions}
            onOptionsChange={setSimOptions}
            canRun={canRun}
            onRun={handleRun}
            onExportReport={handleExportReport}
            onCreateIssue={() => void handleCreateIssueFromFlight()}
          />
        ) : activeView === 'diagnostics' ? (
          <DiagnosticsView
            simulationResult={simulationResult}
            report={analysisReport}
            canRun={canRun}
            onRun={handleRun}
            onExportReport={handleExportReport}
            aiTransport={connection === 'connected' ? forgeAiTransport : undefined}
          />
        ) : activeView === 'notes' ? (
          <NotesView />
        ) : (
          <JiraView
            report={analysisReport}
            configuration={aircraft}
            forgeConnected={connection === 'connected'}
            hasSimulation={simulationResult !== null}
          />
        )}
      </div>

      <ConfigurationDialog
        open={dialogOpen}
        aircraft={aircraft}
        saved={saved}
        savedAt={savedAt}
        draft={draft}
        storageAvailable={storage !== null}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
        onLoad={handleLoad}
        onDelete={handleDeleteSaved}
        onExport={handleExport}
        onImport={handleImport}
        onReset={handleReset}
        onLoadPreset={handleLoadPreset}
      />

      {notice ? (
        <div className="toast" role="status" aria-live="polite" key={notice.id}>
          {notice.text}
        </div>
      ) : null}
    </div>
  );
}
