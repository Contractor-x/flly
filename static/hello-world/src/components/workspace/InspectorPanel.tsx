import type { ReactNode } from 'react';
import type { CalculationResult } from '../../engine/engineeringEngine';
import type {
  AircraftConfiguration,
  CatalogueRecord,
  ComponentInstance,
  Quantity
} from '../../types/aerospace';
import { findOverride, type OverrideValue } from '../../domain/overrides';
import type { CompatibilityReport } from '../../domain/compatibility';
import { Badge, VerificationBadge } from '../ui/Badge';
import { Icon } from '../ui/Icon';
import { formatScalar, scalarTitle, scalarUnit } from '../ui/display.ts';
import { CompatibilityList } from './CompatibilityList';
import { OverrideEditor } from './OverrideEditor';

interface InspectorPanelProps {
  aircraft: AircraftConfiguration;
  performance: CalculationResult;
  catalogue: CatalogueRecord[];
  compatibility: CompatibilityReport;
  selectedComponent?: CatalogueRecord;
  selectedInstance?: ComponentInstance;
  onAddComponent: (component: CatalogueRecord) => void;
  onRemoveInstance: (instanceId: string) => void;
  onInspectInstance: (instanceId: string) => void;
  onShowAircraft: () => void;
  onApplyOverride: (
    instanceId: string,
    parameter: string,
    value: OverrideValue,
    reason: string
  ) => string | undefined;
  onRemoveOverride: (instanceId: string, parameter: string) => void;
}

function isQuantity(value: unknown): value is Quantity {
  return (
    typeof value === 'object' &&
    value !== null &&
    'value' in value &&
    'unit' in value &&
    typeof (value as Quantity).value === 'number'
  );
}

function formatProperty(value: unknown): string {
  if (isQuantity(value)) {
    return `${value.value.toLocaleString(undefined, { maximumFractionDigits: 3 })} ${value.unit}`;
  }

  return String(value);
}

function categoryColor(category: string): string {
  const palette: Record<string, string> = {
    wings: '#1f6feb',
    fuselage: '#6b8794',
    engines: '#f5a524',
    'landing-gear': '#203947',
    'control-surfaces': '#0f8f70',
    cockpit: '#16384a',
    propellers: '#203947',
    'fuel-systems': '#8f6f2a',
    avionics: '#4a6fa8'
  };
  return palette[category] ?? '#6b8794';
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

export function InspectorPanel({
  aircraft,
  performance,
  catalogue,
  compatibility,
  selectedComponent,
  selectedInstance,
  onAddComponent,
  onRemoveInstance,
  onInspectInstance,
  onShowAircraft,
  onApplyOverride,
  onRemoveOverride
}: InspectorPanelProps) {
  const record = selectedComponent;
  const instance = selectedInstance;
  const title = panelTitle(record, instance);
  const subtitle = record?.name ?? aircraft.name;
  const overrideCount = instance?.overrides?.length ?? 0;

  return (
    <aside className="inspector" aria-labelledby="inspector-title">
      <div className="inspector__head">
        <div>
          {record || instance ? (
            <button type="button" className="inspector__back" onClick={onShowAircraft}>
              <Icon name="chevron-left" size={12} />
              Aircraft summary
            </button>
          ) : null}
          <h2 className="inspector__title" id="inspector-title">
            {title}
          </h2>
          <p className="inspector__sub">{subtitle}</p>
        </div>
        <div className="inspector__badges">
          {overrideCount > 0 ? <Badge tone="caution">Experimental</Badge> : null}
          {record ? <VerificationBadge status={record.verificationStatus} /> : null}
        </div>
      </div>

      <div className="inspector__body">
        {record ? (
          <RecordDetails
            aircraft={aircraft}
            catalogue={catalogue}
            compatibility={compatibility}
            component={record}
            instance={instance}
            onAddComponent={onAddComponent}
            onRemoveInstance={onRemoveInstance}
            onApplyOverride={onApplyOverride}
            onRemoveOverride={onRemoveOverride}
          />
        ) : (
          <AircraftSummary
            aircraft={aircraft}
            performance={performance}
            compatibility={compatibility}
            onInspectInstance={onInspectInstance}
            onRemoveInstance={onRemoveInstance}
          />
        )}
      </div>
    </aside>
  );
}

function CollapseSection({
  title,
  meta,
  open = false,
  children
}: {
  title: string;
  meta?: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="inspector__section collapse" open={open}>
      <summary className="inspector__section-title">
        {title}
        {meta ? <span className="collapse__meta">{meta}</span> : null}
      </summary>
      <div className="collapse__body">{children}</div>
    </details>
  );
}

function panelTitle(record?: CatalogueRecord, instance?: ComponentInstance): string {
  if (instance) {
    return 'Installed part';
  }
  if (record) {
    return 'Part preview';
  }
  return 'Aircraft';
}

function RecordDetails({
  aircraft,
  catalogue,
  compatibility,
  component,
  instance,
  onAddComponent,
  onRemoveInstance,
  onApplyOverride,
  onRemoveOverride
}: {
  aircraft: AircraftConfiguration;
  catalogue: CatalogueRecord[];
  compatibility: CompatibilityReport;
  component: CatalogueRecord;
  instance?: ComponentInstance;
  onAddComponent: (component: CatalogueRecord) => void;
  onRemoveInstance: (instanceId: string) => void;
  onApplyOverride: (
    instanceId: string,
    parameter: string,
    value: OverrideValue,
    reason: string
  ) => string | undefined;
  onRemoveOverride: (instanceId: string, parameter: string) => void;
}) {
  const dimensions = component.dimensions
    ? Object.entries(component.dimensions).filter(([, value]) => Boolean(value))
    : [];
  const properties = Object.entries(component.engineeringProperties);
  const interfaces = component.attachments ?? [];
  const overrideCount = instance?.overrides?.length ?? 0;
  const instanceIssues = instance ? compatibility.forInstance(instance.instanceId) : [];
  const parent = instance?.attachment
    ? aircraft.components.find(
        (entry) => entry.instanceId === instance.attachment?.parentInstanceId
      )
    : undefined;
  const parentRecord = parent
    ? catalogue.find((entry) => entry.id === parent.componentId)
    : undefined;
  const parentInterface =
    parentRecord && instance?.attachment
      ? parentRecord.attachments?.find((entry) => entry.id === instance.attachment?.interfaceId)
      : undefined;

  return (
    <>
      {component.description ? <p className="provenance">{component.description}</p> : null}

      <div className="inspector__section">
        <h3 className="inspector__section-title">At a glance</h3>
        <div className="fact-grid">
          <div className="fact">
            <span className="fact__label">Mass</span>
            <span className="fact__value">
              {(instance?.mass ?? component.mass).value.toLocaleString()}
              <span className="fact__unit">{(instance?.mass ?? component.mass).unit}</span>
            </span>
          </div>
          <div className="fact">
            <span className="fact__label">Category</span>
            <span className="fact__value" style={{ fontSize: '12.5px' }}>
              {component.category.replace(/-/g, ' ')}
            </span>
          </div>
          <div className="fact">
            <span className="fact__label">Record version</span>
            <span className="fact__value" style={{ fontSize: '12.5px' }}>
              {component.recordVersion}
            </span>
          </div>
          <div className="fact">
            <span className="fact__label">Interfaces</span>
            <span className="fact__value">{interfaces.length}</span>
          </div>
        </div>
      </div>

      {instance ? (
        <CollapseSection title="Attachment">
          {instance.attachment ? (
            <>
              <div className="kv">
                <span className="kv__key">Parent</span>
                <span className="kv__value">{parent?.name ?? 'Missing parent'}</span>
              </div>
              <div className="kv">
                <span className="kv__key">Interface</span>
                <span className="kv__value">
                  {parentInterface?.label ?? instance.attachment.interfaceId}
                </span>
              </div>
              <div className="kv">
                <span className="kv__key">Interface ID</span>
                <span className="kv__value kv__value--code">
                  {instance.attachment.interfaceId}
                </span>
              </div>
            </>
          ) : (
            <p className="provenance">
              This part has no attachment interface. It sits at a default position in the body
              frame.
            </p>
          )}
          <div className="kv">
            <span className="kv__key">Position</span>
            <span className="kv__value kv__value--code">
              x {instance.position.x.toFixed(2)} · y {instance.position.y.toFixed(2)} · z{' '}
              {instance.position.z.toFixed(2)} m
            </span>
          </div>
        </CollapseSection>
      ) : null}

      {dimensions.length > 0 ? (
        <CollapseSection title="Dimensions" meta={`${dimensions.length} values`}>
          {dimensions.map(([key, value]) => (
            <div className="kv" key={key}>
              <span className="kv__key">{key}</span>
              <span className="kv__value">{formatProperty(value)}</span>
            </div>
          ))}
        </CollapseSection>
      ) : null}

      <CollapseSection title="Engineering properties" meta={`${properties.length} values`}>
        {properties.length > 0 ? (
          properties.map(([key, value]) => {
            const override = instance ? findOverride(instance, key) : undefined;
            return (
              <div className="kv" key={key} data-overridden={Boolean(override)}>
                <span className="kv__key">{key}</span>
                <span className="kv__value">
                  {override ? (
                    <>
                      <s className="kv__original">{formatProperty(override.originalValue)}</s>
                      <strong>{formatProperty(override.overrideValue)}</strong>
                    </>
                  ) : (
                    formatProperty(value)
                  )}
                </span>
              </div>
            );
          })
        ) : (
          <p className="provenance">No engineering properties recorded yet.</p>
        )}
      </CollapseSection>

      {interfaces.length > 0 ? (
        <CollapseSection title="Attachment interfaces" meta={`${interfaces.length} interfaces`}>
          {interfaces.map((attachment) => (
            <div className="kv" key={attachment.id}>
              <span className="kv__key">{attachment.label}</span>
              <span className="kv__value kv__value--code">{attachment.kind}</span>
            </div>
          ))}
        </CollapseSection>
      ) : null}

      <CollapseSection title="Provenance">
        {component.provenance && component.provenance.length > 0 ? (
          component.provenance.map((source) => (
            <div className="source" key={source.sourceId}>
              <p className="provenance">
                <strong>{source.sourceTitle}</strong>
                <br />
                {source.organization ?? 'Organization not recorded'}
                {source.publicationDate ? ` · ${source.publicationDate}` : ''}
              </p>
              <VerificationBadge status={source.verificationStatus} />
              {source.notes ? <p className="source__notes">{source.notes}</p> : null}
            </div>
          ))
        ) : (
          <p className="provenance">No source has been attached to this record.</p>
        )}
      </CollapseSection>

      {component.licensing || (component.corrections && component.corrections.length > 0) ? (
        <CollapseSection title="Record stewardship">
          {component.licensing ? (
            <>
              <div className="kv">
                <span className="kv__key">Licence</span>
                <span className="kv__value">{component.licensing.license}</span>
              </div>
              <div className="kv">
                <span className="kv__key">Redistribution</span>
                <span className="kv__value">{component.licensing.redistribution}</span>
              </div>
              {component.licensing.attribution ? (
                <p className="source__notes">{component.licensing.attribution}</p>
              ) : null}
            </>
          ) : null}
          {(component.corrections ?? []).map((correction) => (
            <div className="correction" key={`${correction.date}:${correction.summary}`}>
              <span className="correction__date">{formatDate(correction.date)}</span>
              <p className="correction__summary">{correction.summary}</p>
              {correction.previousValue || correction.newValue ? (
                <p className="correction__change">
                  {correction.previousValue ?? '—'} → {correction.newValue ?? '—'}
                </p>
              ) : null}
            </div>
          ))}
        </CollapseSection>
      ) : null}

      {instance ? (
        <CollapseSection title="Compatibility">
          <CompatibilityList
            issues={instanceIssues}
            emptyLabel="This part is compatible with the current configuration."
          />
        </CollapseSection>
      ) : null}

      {instance ? (
        <CollapseSection title="Experimental overrides" meta={`${overrideCount} active`}>
          <OverrideEditor
            record={component}
            instance={instance}
            onApply={(parameter, value, reason) =>
              onApplyOverride(instance.instanceId, parameter, value, reason)
            }
            onRemove={(parameter) => onRemoveOverride(instance.instanceId, parameter)}
          />
        </CollapseSection>
      ) : (
        <p className="provenance-note">
          Add this part to the aircraft to record experimental overrides. The catalogue record
          itself is never edited.
        </p>
      )}

      <div className="inspector__actions">
        {instance ? (
          <button
            type="button"
            className="button button--ghost"
            onClick={() => onRemoveInstance(instance.instanceId)}
          >
            <Icon name="trash" size={14} />
            Remove from aircraft
          </button>
        ) : (
          <button
            type="button"
            className="button button--primary"
            onClick={() => onAddComponent(component)}
          >
            <Icon name="plus" size={14} />
            Add to aircraft
          </button>
        )}
      </div>
    </>
  );
}

function AircraftSummary({
  aircraft,
  performance,
  compatibility,
  onInspectInstance,
  onRemoveInstance
}: {
  aircraft: AircraftConfiguration;
  performance: CalculationResult;
  compatibility: CompatibilityReport;
  onInspectInstance: (instanceId: string) => void;
  onRemoveInstance: (instanceId: string) => void;
}) {
  const totalMass = aircraft.components.reduce((sum, item) => sum + item.mass.value, 0);
  const nameCounts = aircraft.components.reduce((counts, item) => {
    counts.set(item.name, (counts.get(item.name) ?? 0) + 1);
    return counts;
  }, new Map<string, number>());
  const nameSeen = new Map<string, number>();

  return (
    <>
      <div className="fact-grid">
        <div className="fact">
          <span className="fact__label">Total mass</span>
          <span className="fact__value" title={scalarTitle(performance.mass.totalMassKg)}>
            {formatScalar(performance.mass.totalMassKg)}
            <span className="fact__unit">{scalarUnit(performance.mass.totalMassKg)}</span>
          </span>
        </div>
        <div className="fact">
          <span className="fact__label">Weight</span>
          <span className="fact__value" title={scalarTitle(performance.mass.weightN)}>
            {formatScalar(performance.mass.weightN)}
            <span className="fact__unit">{scalarUnit(performance.mass.weightN)}</span>
          </span>
        </div>
        <div className="fact">
          <span className="fact__label">Centre of gravity x</span>
          <span
            className="fact__value"
            title={scalarTitle(performance.mass.centreOfGravityM.x)}
          >
            {formatScalar(performance.mass.centreOfGravityM.x, 2)}
            <span className="fact__unit">
              {scalarUnit(performance.mass.centreOfGravityM.x)}
            </span>
          </span>
        </div>
        <div className="fact">
          <span className="fact__label">Installed parts</span>
          <span className="fact__value">{aircraft.components.length}</span>
        </div>
      </div>

      <CollapseSection title="Installed parts" meta={`${aircraft.components.length} installed`} open>
        {aircraft.components.length > 0 ? (
          <div className="installed-list">
            {aircraft.components.map((item) => {
              const share = totalMass > 0 ? (item.mass.value / totalMass) * 100 : 0;
              const occurrence = (nameSeen.get(item.name) ?? 0) + 1;
              nameSeen.set(item.name, occurrence);
              const label =
                (nameCounts.get(item.name) ?? 1) > 1 ? `${item.name} · ${occurrence}` : item.name;

              return (
                <div className="installed-row" key={item.instanceId}>
                  <button
                    type="button"
                    className="installed-row__name"
                    onClick={() => onInspectInstance(item.instanceId)}
                    title={`Inspect ${label}`}
                  >
                    <span
                      className="installed-row__dot"
                      style={{ background: categoryColor(item.category) }}
                      aria-hidden="true"
                    />
                    {label}
                  </button>
                  <span className="installed-row__share">{share.toFixed(0)}%</span>
                  <button
                    type="button"
                    className="installed-row__remove"
                    onClick={() => onRemoveInstance(item.instanceId)}
                    aria-label={`Remove ${label} from the aircraft`}
                    title="Remove part"
                  >
                    <Icon name="trash" size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="provenance">No parts installed. Add a part from the library to begin.</p>
        )}
      </CollapseSection>

      <CollapseSection
        title="Compatibility"
        meta={`${compatibility.errors} errors · ${compatibility.warnings} warnings`}
      >
        <CompatibilityList
          issues={compatibility.issues}
          limit={6}
          onInspect={onInspectInstance}
        />
      </CollapseSection>

      <CollapseSection title="Configuration" meta={`rev ${aircraft.version}`}>
        <div className="kv">
          <span className="kv__key">Revision</span>
          <span className="kv__value">{aircraft.version}</span>
        </div>
        <div className="kv">
          <span className="kv__key">Schema</span>
          <span className="kv__value">v{aircraft.schemaVersion}</span>
        </div>
        <div className="kv">
          <span className="kv__key">Coordinate frame</span>
          <span className="kv__value">Body frame · metres</span>
        </div>
        <div className="kv">
          <span className="kv__key">Model status</span>
          <span className="kv__value">
            <Badge tone="caution">Simplified</Badge>
          </span>
        </div>
      </CollapseSection>

      <CollapseSection title="Model note">
        <p className="provenance-note">
          Engineering values are prototype calculations. Phase 04 replaces hardcoded aerodynamic
          coefficients with deterministic, unit-checked modules.
        </p>
      </CollapseSection>
    </>
  );
}
