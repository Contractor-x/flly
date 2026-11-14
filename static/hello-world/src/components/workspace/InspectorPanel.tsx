import type { CalculationResult } from '../../engine/engineeringEngine';
import type {
  AircraftConfiguration,
  ComponentInstance,
  ComponentRecord,
  Quantity
} from '../../types/aerospace';
import { Badge, VerificationBadge } from '../ui/Badge';
import { Icon } from '../ui/Icon';

interface InspectorPanelProps {
  aircraft: AircraftConfiguration;
  performance: CalculationResult;
  selectedComponent?: ComponentRecord;
  selectedInstance?: ComponentInstance;
  onAddComponent: (component: ComponentRecord) => void;
  onRemoveInstance: (instanceId: string) => void;
  onInspectInstance: (instanceId: string) => void;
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
    return `${value.value.toLocaleString()} ${value.unit}`;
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
    propellers: '#203947'
  };
  return palette[category] ?? '#6b8794';
}

export function InspectorPanel({
  aircraft,
  performance,
  selectedComponent,
  selectedInstance,
  onAddComponent,
  onRemoveInstance,
  onInspectInstance
}: InspectorPanelProps) {
  const record = selectedComponent;
  const instance = selectedInstance;
  const title = panelTitle(record, instance);
  const subtitle = record?.name ?? aircraft.name;

  return (
    <aside className="inspector" aria-labelledby="inspector-title">
      <div className="inspector__head">
        <div>
          <h2 className="inspector__title" id="inspector-title">
            {title}
          </h2>
          <p className="inspector__sub">{subtitle}</p>
        </div>
        {record ? <VerificationBadge status={record.verificationStatus} /> : null}
      </div>

      <div className="inspector__body">
        {record ? (
          <RecordDetails
            component={record}
            instance={instance}
            onAddComponent={onAddComponent}
            onRemoveInstance={onRemoveInstance}
          />
        ) : (
          <AircraftSummary
            aircraft={aircraft}
            performance={performance}
            onInspectInstance={onInspectInstance}
          />
        )}
      </div>
    </aside>
  );
}

function panelTitle(record?: ComponentRecord, instance?: ComponentInstance): string {
  if (instance) {
    return 'Installed part';
  }
  if (record) {
    return 'Part preview';
  }
  return 'Aircraft';
}

function RecordDetails({
  component,
  instance,
  onAddComponent,
  onRemoveInstance
}: {
  component: ComponentRecord;
  instance?: ComponentInstance;
  onAddComponent: (component: ComponentRecord) => void;
  onRemoveInstance: (instanceId: string) => void;
}) {
  const dimensions = component.dimensions
    ? Object.entries(component.dimensions).filter(([, value]) => Boolean(value))
    : [];
  const properties = Object.entries(component.engineeringProperties);

  return (
    <>
      {component.description ? <p className="provenance">{component.description}</p> : null}

      <div className="inspector__section">
        <h3 className="inspector__section-title">At a glance</h3>
        <div className="fact-grid">
          <div className="fact">
            <span className="fact__label">Mass</span>
            <span className="fact__value">
              {component.mass.value.toLocaleString()}
              <span className="fact__unit">{component.mass.unit}</span>
            </span>
          </div>
          <div className="fact">
            <span className="fact__label">Category</span>
            <span className="fact__value" style={{ fontSize: '12.5px' }}>
              {component.category.replace(/-/g, ' ')}
            </span>
          </div>
          {instance ? (
            <div className="fact">
              <span className="fact__label">Position x</span>
              <span className="fact__value">
                {instance.position.x.toFixed(2)}
                <span className="fact__unit">m</span>
              </span>
            </div>
          ) : null}
          {instance ? (
            <div className="fact">
              <span className="fact__label">Position y</span>
              <span className="fact__value">
                {instance.position.y.toFixed(2)}
                <span className="fact__unit">m</span>
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {dimensions.length > 0 ? (
        <div className="inspector__section">
          <h3 className="inspector__section-title">Dimensions</h3>
          {dimensions.map(([key, value]) => (
            <div className="kv" key={key}>
              <span className="kv__key">{key}</span>
              <span className="kv__value">{formatProperty(value)}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="inspector__section">
        <h3 className="inspector__section-title">Engineering properties</h3>
        {properties.length > 0 ? (
          properties.map(([key, value]) => (
            <div className="kv" key={key}>
              <span className="kv__key">{key}</span>
              <span className="kv__value">{formatProperty(value)}</span>
            </div>
          ))
        ) : (
          <p className="provenance">No engineering properties recorded yet.</p>
        )}
      </div>

      <div className="inspector__section">
        <h3 className="inspector__section-title">Provenance</h3>
        {component.provenance && component.provenance.length > 0 ? (
          component.provenance.map((source) => (
            <p className="provenance" key={source.sourceId}>
              <strong>{source.sourceTitle}</strong>
              <br />
              {source.organization ?? 'Organization not recorded'}
              <br />
              <VerificationBadge status={source.verificationStatus} />
            </p>
          ))
        ) : (
          <p className="provenance">No source has been attached to this record.</p>
        )}
        <p className="provenance-note">
          Seed preview only. Phase 03 replaces these records with provenance-verified catalogue
          data.
        </p>
      </div>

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
  onInspectInstance
}: {
  aircraft: AircraftConfiguration;
  performance: CalculationResult;
  onInspectInstance: (instanceId: string) => void;
}) {
  const totalMass = aircraft.components.reduce((sum, item) => sum + item.mass.value, 0);

  return (
    <>
      <div className="fact-grid">
        <div className="fact">
          <span className="fact__label">Total mass</span>
          <span className="fact__value">
            {performance.totalMass.value.toLocaleString()}
            <span className="fact__unit">{performance.totalMass.unit}</span>
          </span>
        </div>
        <div className="fact">
          <span className="fact__label">Weight</span>
          <span className="fact__value">
            {Math.round(performance.weight.value).toLocaleString()}
            <span className="fact__unit">{performance.weight.unit}</span>
          </span>
        </div>
        <div className="fact">
          <span className="fact__label">Centre of gravity x</span>
          <span className="fact__value">
            {performance.centreOfGravity.x.value.toFixed(2)}
            <span className="fact__unit">{performance.centreOfGravity.x.unit}</span>
          </span>
        </div>
        <div className="fact">
          <span className="fact__label">Installed parts</span>
          <span className="fact__value">{aircraft.components.length}</span>
        </div>
      </div>

      <div className="inspector__section">
        <h3 className="inspector__section-title">Mass distribution</h3>
        {aircraft.components.length > 0 ? (
          <div className="mass-list">
            {aircraft.components.map((item) => {
              const share = totalMass > 0 ? (item.mass.value / totalMass) * 100 : 0;
              return (
                <button
                  type="button"
                  className="mass-row"
                  key={item.instanceId}
                  onClick={() => onInspectInstance(item.instanceId)}
                  aria-label={`Inspect ${item.name}`}
                >
                  <span className="mass-row__name">{item.name}</span>
                  <span className="mass-row__value">{share.toFixed(0)}%</span>
                  <span className="mass-row__bar" aria-hidden="true">
                    <span
                      className="mass-row__fill"
                      style={{ width: `${share}%`, background: categoryColor(item.category) }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="provenance">No parts installed. Add a part from the library to begin.</p>
        )}
      </div>

      <div className="inspector__section">
        <h3 className="inspector__section-title">Configuration</h3>
        <div className="kv">
          <span className="kv__key">Version</span>
          <span className="kv__value">{aircraft.version}</span>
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
      </div>

      <p className="provenance-note">
        Engineering values are prototype calculations. Phase 04 replaces hardcoded aerodynamic
        coefficients with deterministic, unit-checked modules.
      </p>
    </>
  );
}
