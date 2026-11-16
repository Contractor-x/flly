import type {
  ComponentRecord,
  Measurement,
  QuantityKind
} from '../domain/types.js';
import { CANONICAL_UNITS, convertTo, round } from '../domain/units.js';
import { provenanceSources } from '../domain/provenance.js';
import type { KnowledgeRepository } from '../repositories/knowledge.repository.js';
import { ServiceError } from './errors.js';

export interface ComponentComparisonRow {
  key: string;
  label: string;
  kind: QuantityKind;
  unit: string;
  values: Array<{
    componentId: string;
    value: number;
    unit: string;
    normalizedValue: number;
    normalizedUnit: string;
  }>;
}

export interface ComponentComparison {
  schemaVersion: number;
  componentCount: number;
  components: Array<{
    id: string;
    title: string;
    category: string;
    verificationStatus: string;
    sources: ReturnType<typeof provenanceSources>;
  }>;
  metrics: ComponentComparisonRow[];
  missing: Array<{
    componentId: string;
    metricKey: string;
    reason: string;
  }>;
  notes: string[];
}

function pushMeasurement(
  rows: Map<
    string,
    { label: string; kind: QuantityKind; values: ComponentComparisonRow['values'] }
  >,
  componentId: string,
  key: string,
  label: string,
  kind: QuantityKind,
  measurement: Measurement
): void {
  const existing = rows.get(key);
  const target =
    existing ?? { label, kind, values: [] as ComponentComparisonRow['values'] };
  const converted = convertTo(measurement.value, measurement.unit, kind);
  if (converted.ok) {
    target.values.push({
      componentId,
      value: measurement.value,
      unit: measurement.unit,
      normalizedValue: round(converted.value),
      normalizedUnit: converted.unit
    });
  }
  rows.set(key, target);
}

export class ComponentService {
  readonly #repository: KnowledgeRepository;

  constructor(repository: KnowledgeRepository) {
    this.#repository = repository;
  }

  get(componentId: string): ComponentRecord {
    const record = this.#repository.getComponent(componentId);
    if (!record) {
      throw new ServiceError(
        'NOT_FOUND',
        `No component record matches id "${componentId}".`,
        { componentId }
      );
    }
    return record;
  }

  list(): readonly ComponentRecord[] {
    return this.#repository.listComponents();
  }

  compare(componentIds: readonly string[]): ComponentComparison {
    const uniqueIds = [...new Set(componentIds)];
    if (uniqueIds.length < 2) {
      throw new ServiceError(
        'INVALID_INPUT',
        'Compare at least two distinct component ids.'
      );
    }
    if (uniqueIds.length > 6) {
      throw new ServiceError(
        'INVALID_INPUT',
        'Compare at most six components in one request.'
      );
    }

    const components = uniqueIds.map((id) => this.get(id));
    const rows = new Map<
      string,
      { label: string; kind: QuantityKind; values: ComponentComparisonRow['values'] }
    >();

    for (const component of components) {
      pushMeasurement(
        rows,
        component.id,
        'mass',
        'Mass',
        'mass',
        component.mass
      );
      for (const [dimension, measurement] of Object.entries(component.dimensions)) {
        pushMeasurement(
          rows,
          component.id,
          `dimension.${dimension}`,
          `Dimension: ${dimension}`,
          'length',
          measurement
        );
      }
      for (const specification of component.specifications) {
        pushMeasurement(
          rows,
          component.id,
          `specification.${specification.key}`,
          specification.label,
          specification.kind,
          specification
        );
      }
    }

    const metrics: ComponentComparisonRow[] = [...rows.entries()]
      .map(([key, row]) => ({
        key,
        label: row.label,
        kind: row.kind,
        unit: CANONICAL_UNITS[row.kind],
        values: [...row.values].sort((left, right) =>
          left.componentId.localeCompare(right.componentId)
        )
      }))
      .sort((left, right) => left.key.localeCompare(right.key));

    const missing: ComponentComparison['missing'] = [];
    for (const row of metrics) {
      for (const component of components) {
        if (!row.values.some((value) => value.componentId === component.id)) {
          missing.push({
            componentId: component.id,
            metricKey: row.key,
            reason: 'Metric is not published on this component record.'
          });
        }
      }
    }

    return {
      schemaVersion: 1,
      componentCount: components.length,
      components: components.map((component) => ({
        id: component.id,
        title: component.title,
        category: component.category,
        verificationStatus: component.verificationStatus,
        sources: provenanceSources(component.provenance)
      })),
      metrics,
      missing,
      notes: [
        'Values are normalised to canonical units before comparison.',
        'Absent metrics are reported as missing; they are never assumed to be zero.',
        'Fixture values are FLLY illustrative estimates, not manufacturer specifications.'
      ]
    };
  }
}
