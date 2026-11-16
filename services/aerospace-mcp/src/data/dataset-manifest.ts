import { createHash } from 'node:crypto';
import type {
  AircraftRecord,
  ComponentRecord,
  DatasetAudit,
  DatasetAuditIssue,
  DatasetCoverage,
  DatasetManifest,
  DatasetStats,
  EngineRecord,
  EquationRecord,
  ReferenceRecord,
  Specification
} from '../domain/types.js';
import {
  DATASET_VERSION,
  KNOWLEDGE_SCHEMA_VERSION,
  SERVER_VERSION,
  TOPICS
} from '../domain/types.js';
import { isKnownUnit, kindsCompatible, unitKind } from '../domain/units.js';

/**
 * Dataset manifest and self-audit.
 *
 * The audit is deliberately adversarial: it checks the properties an expert
 * reviewer would check first — identifiers, versions, units, dimensions,
 * referential integrity, mass balance, source resolution, and URL policy.
 * A warning is still visible evidence; an error fails the dataset test.
 */

export interface DatasetInput {
  aircraft: readonly AircraftRecord[];
  components: readonly ComponentRecord[];
  engines: readonly EngineRecord[];
  equations: readonly EquationRecord[];
  references: readonly ReferenceRecord[];
  stats: DatasetStats;
}

const REVISION = '2026-11-16';
const SEMVER = /^\d+\.\d+\.\d+$/;

const COMPONENT_CATEGORIES = new Set([
  'wings',
  'fuselage',
  'empennage',
  'engines',
  'landing-gear',
  'control-surfaces',
  'propellers',
  'fuel-systems',
  'avionics',
  'electrical',
  'thermal',
  'ice-protection',
  'cabin-systems',
  'structures'
]);

const ENGINE_TYPES = new Set([
  'turbofan',
  'turbojet',
  'turboprop',
  'turboshaft',
  'piston',
  'electric'
]);

const NEGATIVE_ALLOWED: ReadonlySet<string> = new Set([
  'temperature',
  'temperature-gradient',
  'angle'
]);

const AIRCRAFT_STATUSES = new Set([
  'design-study',
  'concept',
  'in-service',
  'retired'
]);

function issue(
  severity: 'error' | 'warning',
  code: string,
  message: string,
  recordId?: string
): DatasetAuditIssue {
  return recordId
    ? { severity, code, message, recordId }
    : { severity, code, message };
}

function allRecords(input: DatasetInput) {
  return [
    ...input.aircraft,
    ...input.components,
    ...input.engines,
    ...input.equations,
    ...input.references
  ];
}

function checkSpecification(
  recordId: string,
  entry: Specification,
  issues: DatasetAuditIssue[]
): void {
  if (!Number.isFinite(entry.value)) {
    issues.push(
      issue('error', 'NON_FINITE_VALUE', `Specification "${entry.key}" is not a finite number.`, recordId)
    );
    return;
  }
  if (entry.value < 0 && !NEGATIVE_ALLOWED.has(entry.kind)) {
    issues.push(
      issue('error', 'NEGATIVE_VALUE', `Specification "${entry.key}" is negative for kind ${entry.kind}.`, recordId)
    );
  }
  if (!isKnownUnit(entry.unit)) {
    issues.push(
      issue('error', 'UNKNOWN_UNIT', `Specification "${entry.key}" uses unknown unit "${entry.unit}".`, recordId)
    );
    return;
  }
  const measuredKind = unitKind(entry.unit);
  if (!kindsCompatible(entry.kind, measuredKind)) {
    issues.push(
      issue(
        'error',
        'UNIT_KIND_MISMATCH',
        `Specification "${entry.key}" declares ${entry.kind} but unit "${entry.unit}" measures ${measuredKind ?? 'unknown'}.`,
        recordId
      )
    );
  }
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function near(left: number, right: number, tolerance: number): boolean {
  return Math.abs(left - right) <= tolerance;
}

export function auditDataset(input: DatasetInput): DatasetAudit {
  const issues: DatasetAuditIssue[] = [];
  const records = allRecords(input);
  const referenceIds = new Set(input.references.map((record) => record.id));
  const recordIds = new Set<string>();
  const componentById = new Map(input.components.map((record) => [record.id, record]));
  const engineById = new Map(input.engines.map((record) => [record.id, record]));

  const checksRun = [
    'identifier uniqueness',
    'record schema version',
    'record semver',
    'provenance presence and confidence',
    'source reference resolution',
    'provenance source resolution',
    'specification unit and dimension checks',
    'component category and mass',
    'engine-to-component linkage and mass agreement',
    'aircraft mass-balance closure',
    'aircraft component and engine reference integrity',
    'aircraft gear and fuel capacity screening',
    'equation variable unit syntax',
    'reference URL policy',
    'duplicate correction detection'
  ];

  for (const record of records) {
    if (recordIds.has(record.id)) {
      issues.push(issue('error', 'DUPLICATE_ID', `Record id "${record.id}" is used more than once.`, record.id));
    }
    recordIds.add(record.id);

    if (record.schemaVersion !== KNOWLEDGE_SCHEMA_VERSION) {
      issues.push(
        issue(
          'error',
          'SCHEMA_VERSION_MISMATCH',
          `Record uses schema ${record.schemaVersion}, expected ${KNOWLEDGE_SCHEMA_VERSION}.`,
          record.id
        )
      );
    }
    if (!SEMVER.test(record.recordVersion)) {
      issues.push(
        issue('error', 'INVALID_RECORD_VERSION', `Record version "${record.recordVersion}" is not semver.`, record.id)
      );
    }
    if (record.provenance.length === 0) {
      issues.push(issue('error', 'MISSING_PROVENANCE', 'Record has no provenance.', record.id));
    }
    for (const entry of record.provenance) {
      if (!entry.confidence) {
        issues.push(issue('error', 'MISSING_CONFIDENCE', 'Provenance entry has no confidence level.', record.id));
      }
      if (!referenceIds.has(entry.sourceId)) {
        issues.push(
          issue(
            'error',
            'UNRESOLVED_PROVENANCE_SOURCE',
            `Provenance source "${entry.sourceId}" has no matching reference record.`,
            record.id
          )
        );
      }
      if (entry.url && !entry.url.startsWith('https://')) {
        issues.push(
          issue('warning', 'NON_HTTPS_URL', `Provenance URL "${entry.url}" is not HTTPS.`, record.id)
        );
      }
    }
    if (record.recordType !== 'reference' && record.sourceReferences.length === 0) {
      issues.push(
        issue('warning', 'NO_SOURCE_REFERENCE', 'Record cites no secondary source.', record.id)
      );
    }
    if (new Set(record.sourceReferences).size !== record.sourceReferences.length) {
      issues.push(
        issue('error', 'DUPLICATE_SOURCE_REFERENCE', 'Record cites the same source more than once.', record.id)
      );
    }
    for (const sourceId of record.sourceReferences) {
      if (!referenceIds.has(sourceId)) {
        issues.push(
          issue(
            'error',
            'UNRESOLVED_SOURCE_REFERENCE',
            `Source reference "${sourceId}" has no matching reference record.`,
            record.id
          )
        );
      }
    }
    if (record.tags.length === 0) {
      issues.push(issue('warning', 'NO_TAGS', 'Record has no tags.', record.id));
    }
    const correctionKeys = (record.corrections ?? []).map((entry) => `${entry.date}:${entry.summary}`);
    if (new Set(correctionKeys).size !== correctionKeys.length) {
      issues.push(
        issue('error', 'DUPLICATE_CORRECTION', 'Record has duplicate correction entries.', record.id)
      );
    }
  }

  for (const component of input.components) {
    if (!COMPONENT_CATEGORIES.has(component.category)) {
      issues.push(
        issue('error', 'INVALID_COMPONENT_CATEGORY', `Unknown category "${component.category}".`, component.id)
      );
    }
    if (!(component.mass.value > 0) || !isKnownUnit(component.mass.unit)) {
      issues.push(
        issue('error', 'INVALID_MASS', `Component mass ${component.mass.value} ${component.mass.unit} is not a positive known mass.`, component.id)
      );
    }
    if (unitKind(component.mass.unit) !== 'mass') {
      issues.push(issue('error', 'MASS_UNIT_MISMATCH', 'Component mass unit is not a mass unit.', component.id));
    }
    for (const [key, measurement] of Object.entries(component.dimensions)) {
      if (!Number.isFinite(measurement.value) || measurement.value <= 0) {
        issues.push(
          issue('error', 'INVALID_DIMENSION', `Dimension "${key}" must be positive and finite.`, component.id)
        );
      }
      if (!isKnownUnit(measurement.unit)) {
        issues.push(
          issue('error', 'UNKNOWN_DIMENSION_UNIT', `Dimension "${key}" uses unknown unit "${measurement.unit}".`, component.id)
        );
      }
    }
    for (const entry of component.specifications) {
      checkSpecification(component.id, entry, issues);
    }
  }

  for (const engine of input.engines) {
    if (!ENGINE_TYPES.has(engine.engineType)) {
      issues.push(issue('error', 'INVALID_ENGINE_TYPE', `Unknown engine type "${engine.engineType}".`, engine.id));
    }
    const component = componentById.get(engine.componentId);
    if (!component) {
      issues.push(
        issue('error', 'UNRESOLVED_ENGINE_COMPONENT', `Engine links to missing component "${engine.componentId}".`, engine.id)
      );
    } else {
      if (component.category !== 'engines') {
        issues.push(
          issue('error', 'ENGINE_COMPONENT_CATEGORY', `Linked component "${component.id}" is not in the engines category.`, engine.id)
        );
      }
      if (!near(engine.mass.value, component.mass.value, 0.01)) {
        issues.push(
          issue(
            'error',
            'ENGINE_MASS_MISMATCH',
            `Engine mass ${engine.mass.value} kg differs from component mass ${component.mass.value} kg.`,
            engine.id
          )
        );
      }
    }
    if (!(engine.mass.value > 0)) {
      issues.push(issue('error', 'INVALID_ENGINE_MASS', 'Engine mass must be positive.', engine.id));
    }
    for (const entry of engine.specifications) {
      checkSpecification(engine.id, entry, issues);
    }
  }

  for (const aircraft of input.aircraft) {
    if (!AIRCRAFT_STATUSES.has(aircraft.status)) {
      issues.push(issue('error', 'INVALID_AIRCRAFT_STATUS', `Unknown aircraft status "${aircraft.status}".`, aircraft.id));
    }
    const breakdown = aircraft.massBreakdown;
    const total = breakdown.emptyMass.value + breakdown.payload.value + breakdown.fuel.value;
    if (!near(total, breakdown.maxTakeoffMass.value, 0.5)) {
      issues.push(
        issue(
          'error',
          'MASS_BREAKDOWN_MISMATCH',
          `Empty + payload + fuel = ${total} kg, but MTOW is ${breakdown.maxTakeoffMass.value} kg.`,
          aircraft.id
        )
      );
    }
    if (!(breakdown.maxTakeoffMass.value > breakdown.emptyMass.value)) {
      issues.push(issue('error', 'MTOW_NOT_ABOVE_EMPTY', 'MTOW must exceed empty mass.', aircraft.id));
    }
    if (aircraft.engineCount < 0) {
      issues.push(issue('error', 'INVALID_ENGINE_COUNT', 'Engine count cannot be negative.', aircraft.id));
    }
    if (aircraft.engineCount > 0 && aircraft.engineIds.length === 0) {
      issues.push(issue('error', 'MISSING_ENGINE_IDS', 'Powered aircraft must name at least one engine id.', aircraft.id));
    }
    if (aircraft.engineCount === 0 && aircraft.engineIds.length > 0) {
      issues.push(issue('error', 'UNPOWERED_AIRCRAFT_ENGINE_IDS', 'Unpowered aircraft must not list engine ids.', aircraft.id));
    }
    if (new Set(aircraft.componentIds).size !== aircraft.componentIds.length) {
      issues.push(issue('error', 'DUPLICATE_COMPONENT_ID', 'Aircraft lists the same component twice.', aircraft.id));
    }
    let componentMass = 0;
    for (const componentId of aircraft.componentIds) {
      const component = componentById.get(componentId);
      if (!component) {
        issues.push(
          issue('error', 'UNRESOLVED_COMPONENT', `Aircraft links to missing component "${componentId}".`, aircraft.id)
        );
        continue;
      }
      componentMass += component.mass.value;
    }
    if (componentMass > breakdown.emptyMass.value) {
      issues.push(
        issue(
          'error',
          'COMPONENT_MASS_EXCEEDS_EMPTY',
          `Listed component masses total ${componentMass} kg, above empty mass ${breakdown.emptyMass.value} kg.`,
          aircraft.id
        )
      );
    }
    for (const engineId of aircraft.engineIds) {
      if (!engineById.has(engineId)) {
        issues.push(
          issue('error', 'UNRESOLVED_ENGINE', `Aircraft links to missing engine "${engineId}".`, aircraft.id)
        );
      }
    }

    const gear = aircraft.componentIds
      .map((id) => componentById.get(id))
      .find((component) => component?.category === 'landing-gear');
    const gearCapacity = gear?.specifications.find((entry) => entry.key === 'maxLoadCapacity');
    if (gear && gearCapacity && gearCapacity.value < breakdown.maxTakeoffMass.value) {
      issues.push(
        issue(
          'error',
          'GEAR_UNDER_RATED',
          `Gear "${gear.id}" rates ${gearCapacity.value} kg below MTOW ${breakdown.maxTakeoffMass.value} kg.`,
          aircraft.id
        )
      );
    }

    if (breakdown.fuel.value > 0) {
      const fuelSystem = aircraft.componentIds
        .map((id) => componentById.get(id))
        .find((component) => component?.category === 'fuel-systems');
      const capacity = fuelSystem?.specifications.find(
        (entry) => entry.key === 'fuelMassCapacity'
      );
      if (fuelSystem && capacity && breakdown.fuel.value > capacity.value) {
        issues.push(
          issue(
            'warning',
            'FUEL_CAPACITY_EXCEEDED',
            `Fuel ${breakdown.fuel.value} kg exceeds the recorded ${capacity.value} kg usable capacity of "${fuelSystem.id}".`,
            aircraft.id
          )
        );
      }
    }
  }

  for (const equation of input.equations) {
    for (const variable of equation.variables) {
      if (!variable.unit || variable.unit.trim().length === 0) {
        issues.push(
          issue('error', 'MISSING_VARIABLE_UNIT', `Variable "${variable.symbol}" has no unit.`, equation.id)
        );
      }
    }
    if (!TOPICS.includes(equation.topic)) {
      issues.push(issue('error', 'INVALID_EQUATION_TOPIC', `Unknown topic "${equation.topic}".`, equation.id));
    }
    if (!equation.equation.includes('=')) {
      issues.push(issue('error', 'INVALID_EQUATION', 'Equation text has no equals sign.', equation.id));
    }
  }

  for (const reference of input.references) {
    if (reference.url && !reference.url.startsWith('https://')) {
      issues.push(issue('warning', 'NON_HTTPS_URL', `Reference URL "${reference.url}" is not HTTPS.`, reference.id));
    }
    if (!reference.permittedUse || reference.permittedUse.length < 20) {
      issues.push(
        issue('error', 'WEAK_PERMITTED_USE', 'Reference permitted-use statement is missing or too short.', reference.id)
      );
    }
  }

  const errors = issues.filter((entry) => entry.severity === 'error').length;
  const warnings = issues.filter((entry) => entry.severity === 'warning').length;

  return {
    ok: errors === 0,
    errors,
    warnings,
    checksRun,
    issues
  };
}

function checksumOf(input: DatasetInput): string {
  const payload = JSON.stringify({
    aircraft: input.aircraft,
    components: input.components,
    engines: input.engines,
    equations: input.equations,
    references: input.references
  });
  return `sha256:${createHash('sha256').update(payload).digest('hex')}`;
}

function coverageOf(input: DatasetInput): DatasetCoverage {
  const componentsByCategory: Record<string, number> = {};
  for (const component of input.components) {
    componentsByCategory[component.category] = (componentsByCategory[component.category] ?? 0) + 1;
  }
  const enginesByType: Record<string, number> = {};
  for (const engine of input.engines) {
    enginesByType[engine.engineType] = (enginesByType[engine.engineType] ?? 0) + 1;
  }
  const equationsByTopic: Record<string, number> = {};
  for (const equation of input.equations) {
    equationsByTopic[equation.topic] = (equationsByTopic[equation.topic] ?? 0) + 1;
  }
  const aircraftByStatus: Record<string, number> = {};
  for (const aircraft of input.aircraft) {
    aircraftByStatus[aircraft.status] = (aircraftByStatus[aircraft.status] ?? 0) + 1;
  }
  return { componentsByCategory, enginesByType, equationsByTopic, aircraftByStatus };
}

export function createDatasetManifest(input: DatasetInput): DatasetManifest {
  const corrections = allRecords(input).flatMap((record) =>
    (record.corrections ?? []).map((entry) => ({
      recordId: record.id,
      date: entry.date,
      summary: entry.summary
    }))
  );

  return {
    datasetVersion: DATASET_VERSION,
    schemaVersion: KNOWLEDGE_SCHEMA_VERSION,
    serverVersion: SERVER_VERSION,
    revision: REVISION,
    checksum: checksumOf(input),
    counts: { ...input.stats },
    coverage: coverageOf(input),
    audit: auditDataset(input),
    uncertaintyPolicy: [
      'Every numeric value is either cited to a source or explicitly labelled an FLLY estimate.',
      'Verification status describes the evidence; confidence describes extraction or estimate quality.',
      'Component masses are dry hardware masses unless the summary says otherwise.',
      'Aircraft fuel is consumable fuel; electric batteries are counted in empty mass with fuel set to zero.',
      'Masses are point estimates without statistical uncertainty; do not read them as tolerance-bound.',
      'Public-domain geometry does not make attached coefficients, loads, or masses source data.'
    ],
    corrections,
    revisionHistory: [
      {
        revision: 'flly-aerospace-fixtures-1',
        date: '2026-10-14',
        summary: 'Initial Phase 07 illustrative catalogue with 2 aircraft, 11 components, 2 engines, 14 equations, and 7 references.'
      },
      {
        revision: 'flly-aerospace-fixtures-2',
        date: REVISION,
        summary:
          'Schema 2 expansion: 14 aircraft, 80+ components, 11 engines, 40 equations, 30 references, mass breakdowns, confidence, corrections, and a machine-checked dataset audit.'
      }
    ]
  };
}
