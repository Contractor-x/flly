import type {
  AircraftConfiguration,
  CatalogueRecord,
  Quantity
} from '../../types/aerospace.ts';
import type { WingGeometry } from './aerodynamics.ts';
import { DEFAULT_OSWALD_EFFICIENCY, THIN_AIRFOIL_LIFT_SLOPE_PER_RAD } from './constants.ts';
import type { EngineInput } from './propulsion.ts';
import type { MassBody } from './massProperties.ts';
import { issue, type EngineeringIssue } from './result.ts';
import { isDimension, toCanonical, type Dimension } from './units.ts';

/**
 * Resolves a stored aircraft configuration into the explicit physical inputs
 * the engineering core needs.
 *
 * The resolver never invents a value. If a wing area, coefficient, or thrust
 * rating is missing or has the wrong unit, the corresponding model input stays
 * undefined and an issue explains why.
 */

export interface ModelAssumption {
  id: string;
  statement: string;
  basis: string;
}

export const MODEL_ASSUMPTIONS: readonly ModelAssumption[] = [
  {
    id: 'thin-airfoil-lift-slope',
    statement: 'Lift-curve slope is 2π per radian.',
    basis:
      'Thin-airfoil theory for attached flow. It is a modelling assumption for this wing, not a measured value.'
  },
  {
    id: 'symmetric-zero-lift-angle',
    statement: 'The zero-lift angle of attack is 0°.',
    basis:
      'The reference section is symmetric. Cambered sections would need a recorded zero-lift angle.'
  },
  {
    id: 'oswald-efficiency',
    statement: `Oswald span efficiency is ${DEFAULT_OSWALD_EFFICIENCY}.`,
    basis:
      'A typical subsonic value used until a wing record publishes a measured efficiency.'
  },
  {
    id: 'static-thrust',
    statement: 'Rated thrust scales linearly with throttle and is independent of speed and altitude.',
    basis: 'Simplified propulsion model; Phase 05 replaces it with an engine deck.'
  },
  {
    id: 'standard-gravity',
    statement: 'Standard gravity is 9.80665 m/s².',
    basis: 'CGPM conventional value, used to convert mass to weight.'
  },
  {
    id: 'dry-component-mass',
    statement: 'Component masses are dry hardware masses and exclude fuel.',
    basis: 'Catalogue records do not yet carry a loaded fuel mass.'
  }
];

export interface ModelInput {
  name: string;
  value: number;
  unit: string;
  source: 'catalogue' | 'configuration';
  recordId?: string;
  recordVersion?: string;
  property?: string;
}

export interface AircraftModel {
  configurationId: string;
  revision: number;
  bodies: MassBody[];
  wing?: WingGeometry;
  engines: EngineInput[];
  issues: EngineeringIssue[];
  inputs: ModelInput[];
  assumptions: readonly ModelAssumption[];
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function propertyPath(record: CatalogueRecord, key: string): string {
  return `${record.id}.${key}`;
}

function readNumberProperty(
  record: CatalogueRecord,
  key: string,
  issues: EngineeringIssue[]
): number | undefined {
  const value = record.engineeringProperties[key];

  if (isFiniteNumber(value)) {
    return value;
  }

  issues.push(
    issue(
      'invalid-engineering-property',
      'error',
      `${record.name} does not publish a finite numeric "${key}". The calculation cannot continue without it.`,
      propertyPath(record, key)
    )
  );
  return undefined;
}

function readQuantityProperty(
  record: CatalogueRecord,
  key: string,
  dimension: Dimension,
  issues: EngineeringIssue[],
  inputs: ModelInput[],
  severity: 'error' | 'warning' = 'error'
): number | undefined {
  const value = record.engineeringProperties[key];

  if (value === undefined) {
    issues.push(
      issue(
        'missing-engineering-property',
        severity,
        `${record.name} does not publish "${key}". The calculation cannot continue without it.`,
        propertyPath(record, key)
      )
    );
    return undefined;
  }

  if (!isDimension(value, dimension)) {
    issues.push(
      issue(
        'property-missing-unit',
        severity,
        `${record.name} publishes "${key}" without a recognised ${dimension} unit. Add an explicit unit before using the record.`,
        propertyPath(record, key)
      )
    );
    return undefined;
  }

  const converted = toCanonical(value as Quantity, dimension);
  if (!converted.ok) {
    issues.push(
      issue(
        'invalid-engineering-property',
        severity,
        `${record.name} has an unusable "${key}": ${converted.message}`,
        propertyPath(record, key)
      )
    );
    return undefined;
  }

  inputs.push({
    name: key,
    value: converted.value,
    unit: converted.unit,
    source: 'catalogue',
    recordId: record.id,
    recordVersion: record.recordVersion,
    property: key
  });

  return converted.value;
}

function resolveWing(
  instances: AircraftConfiguration['components'],
  catalogueById: Map<string, CatalogueRecord>,
  issues: EngineeringIssue[],
  inputs: ModelInput[]
): WingGeometry | undefined {
  const wings = instances.filter((instance) => instance.category === 'wings');

  if (wings.length === 0) {
    issues.push(
      issue(
        'no-wing',
        'error',
        'No wing is installed, so lift and drag cannot be calculated for this configuration.'
      )
    );
    return undefined;
  }

  if (wings.length > 1) {
    issues.push(
      issue(
        'multiple-wings',
        'warning',
        `This configuration has ${wings.length} wings. The first installed wing is used as the reference wing; other wings still contribute mass and position.`
      )
    );
  }

  const wingInstance = wings[0];
  const record = catalogueById.get(wingInstance.componentId);

  if (!record) {
    issues.push(
      issue(
        'missing-wing-record',
        'error',
        `The wing instance "${wingInstance.instanceId}" references catalogue record "${wingInstance.componentId}", which is not loaded.`,
        wingInstance.instanceId
      )
    );
    return undefined;
  }

  const referenceAreaM2 = readQuantityProperty(record, 'surfaceArea', 'area', issues, inputs);
  const maxLiftCoefficient = readNumberProperty(record, 'maxLiftCoefficient', issues);
  const zeroLiftDragCoefficient = readNumberProperty(
    record,
    'zeroLiftDragCoefficient',
    issues
  );
  const aspectRatio = readNumberProperty(record, 'aspectRatio', issues);

  if (
    referenceAreaM2 === undefined ||
    maxLiftCoefficient === undefined ||
    zeroLiftDragCoefficient === undefined ||
    aspectRatio === undefined
  ) {
    return undefined;
  }

  return {
    referenceAreaM2,
    maxLiftCoefficient,
    zeroLiftDragCoefficient,
    aspectRatio,
    oswaldEfficiency: DEFAULT_OSWALD_EFFICIENCY,
    liftCurveSlopePerRad: THIN_AIRFOIL_LIFT_SLOPE_PER_RAD,
    zeroLiftAngleDeg: 0
  };
}

function resolveEngines(
  instances: AircraftConfiguration['components'],
  catalogueById: Map<string, CatalogueRecord>,
  issues: EngineeringIssue[],
  inputs: ModelInput[]
): EngineInput[] {
  const engines = instances.filter((instance) => instance.category === 'engines');

  if (engines.length === 0) {
    issues.push(
      issue(
        'no-engine',
        'warning',
        'No engine is installed, so thrust and fuel flow are unavailable.'
      )
    );
    return [];
  }

  return engines.map((instance) => {
    const record = catalogueById.get(instance.componentId);

    if (!record) {
      issues.push(
        issue(
          'missing-engine-record',
          'error',
          `The engine instance "${instance.instanceId}" references catalogue record "${instance.componentId}", which is not loaded.`,
          instance.instanceId
        )
      );
      return { id: instance.instanceId };
    }

    const maxThrustN = readQuantityProperty(
      record,
      'maxThrust',
      'force',
      issues,
      inputs,
      'warning'
    );
    const specificFuelConsumptionKgPerNs = readQuantityProperty(
      record,
      'specificFuelConsumption',
      'specific-fuel-consumption',
      issues,
      inputs,
      'warning'
    );

    if (maxThrustN === undefined && record.engineeringProperties.shaftPower !== undefined) {
      issues.push(
        issue(
          'shaft-power-not-modelled',
          'warning',
          `${record.name} publishes shaft power but no thrust rating. Phase 04 does not convert shaft power into thrust; that requires a propeller model.`,
          instance.instanceId
        )
      );
    }

    return {
      id: instance.instanceId,
      maxThrustN,
      specificFuelConsumptionKgPerNs
    };
  });
}

export function buildAircraftModel(
  configuration: AircraftConfiguration,
  catalogue: readonly CatalogueRecord[]
): AircraftModel {
  const issues: EngineeringIssue[] = [];
  const inputs: ModelInput[] = [];

  if (configuration.schemaVersion !== 1) {
    issues.push(
      issue(
        'unsupported-configuration-schema',
        'warning',
        `The configuration uses schema version ${configuration.schemaVersion}; this engine reads version 1.`
      )
    );
  }

  const components = Array.isArray(configuration.components)
    ? configuration.components
    : [];

  if (!Array.isArray(configuration.components)) {
    issues.push(
      issue(
        'invalid-configuration',
        'error',
        'The configuration has no component list, so no engineering calculation can run.'
      )
    );
  }

  const seen = new Set<string>();
  components.forEach((instance) => {
    if (seen.has(instance.instanceId)) {
      issues.push(
        issue(
          'duplicate-instance-id',
          'error',
          `Instance ID "${instance.instanceId}" appears more than once.`,
          instance.instanceId
        )
      );
    }
    seen.add(instance.instanceId);
  });

  const catalogueById = new Map(catalogue.map((record) => [record.id, record]));

  const bodies: MassBody[] = components.map((instance) => {
    const record = catalogueById.get(instance.componentId);

    if (!record) {
      issues.push(
        issue(
          'missing-catalogue-record',
          'error',
          `Instance "${instance.instanceId}" references catalogue record "${instance.componentId}", which is not loaded.`,
          instance.instanceId
        )
      );
    }

    const converted = toCanonical(instance.mass, 'mass');
    if (!converted.ok) {
      issues.push(
        issue(
          'invalid-mass-unit',
          'error',
          `Instance "${instance.instanceId}" has an unusable mass: ${converted.message}`,
          instance.instanceId
        )
      );
    }

    return {
      id: instance.instanceId,
      massKg: converted.ok ? converted.value : Number.NaN,
      positionM: { ...instance.position }
    };
  });

  const wing = resolveWing(components, catalogueById, issues, inputs);
  const engines = resolveEngines(components, catalogueById, issues, inputs);

  return {
    configurationId: configuration.id,
    revision: configuration.version,
    bodies,
    wing,
    engines,
    issues,
    inputs,
    assumptions: MODEL_ASSUMPTIONS
  };
}
