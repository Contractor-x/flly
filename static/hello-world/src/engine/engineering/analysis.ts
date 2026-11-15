import type { AircraftConfiguration, CatalogueRecord } from '../../types/aerospace.ts';
import { buildAircraftModel, type AircraftModel, type ModelAssumption } from './aircraftModel.ts';
import { standardAtmosphere } from './atmosphere.ts';
import { evaluateAerodynamics } from './aerodynamics.ts';
import { evaluateMassProperties } from './massProperties.ts';
import { evaluatePropulsion } from './propulsion.ts';
import { evaluateForceBalance } from './forceBalance.ts';
import {
  analysisStatus,
  available,
  issue,
  unavailable,
  withProvenance,
  type AnalysisStatus,
  type EngineeringIssue,
  type ScalarResult
} from './result.ts';

/**
 * Deterministic analysis of one aircraft model at one flight condition.
 *
 * Every available value is linked to a provenance entry describing the
 * equation, the inputs it used, and the modelling assumptions behind it.
 */

export interface FlightCondition {
  airspeedMs: number;
  altitudeM: number;
  angleOfAttackDeg: number;
  throttle: number;
}

/** The condition used by the workspace overview, stated explicitly. */
export const NOMINAL_CONDITION: FlightCondition = {
  airspeedMs: 75,
  altitudeM: 0,
  angleOfAttackDeg: 4,
  throttle: 0.6
};

export interface ProvenanceInput {
  name: string;
  value: number | string;
  unit?: string;
  source: 'condition' | 'configuration' | 'catalogue' | 'model';
  recordId?: string;
  recordVersion?: string;
}

export interface CalculationProvenance {
  id: string;
  label: string;
  equation: string;
  inputs: ProvenanceInput[];
  assumptionIds: readonly string[];
}

export interface EngineeringAnalysis {
  status: AnalysisStatus;
  condition: FlightCondition;
  atmosphere: {
    densityKgM3: ScalarResult;
    temperatureK: ScalarResult;
    pressurePa: ScalarResult;
    speedOfSoundMs: ScalarResult;
  };
  mass: {
    totalMassKg: ScalarResult;
    weightN: ScalarResult;
    centreOfGravityM: {
      x: ScalarResult;
      y: ScalarResult;
      z: ScalarResult;
    };
  };
  aerodynamics: {
    dynamicPressurePa: ScalarResult;
    liftCoefficient: ScalarResult;
    liftN: ScalarResult;
    dragCoefficient: ScalarResult;
    dragN: ScalarResult;
  };
  propulsion: {
    thrustN: ScalarResult;
    fuelFlowKgS: ScalarResult;
  };
  forceBalance: {
    netLongitudinalForceN: ScalarResult;
    netVerticalForceN: ScalarResult;
    liftToWeight: ScalarResult;
    thrustToWeight: ScalarResult;
    liftToDrag: ScalarResult;
    specificExcessPowerWkg: ScalarResult;
  };
  issues: EngineeringIssue[];
  provenance: CalculationProvenance[];
  assumptions: readonly ModelAssumption[];
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function uniqueIssues(issues: readonly EngineeringIssue[]): EngineeringIssue[] {
  const seen = new Set<string>();
  return issues.filter((entry) => {
    const key = `${entry.code}|${entry.field ?? ''}|${entry.message}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function conditionInput(name: string, value: number | string, unit?: string): ProvenanceInput {
  return { name, value, unit, source: 'condition' };
}

function scalarInput(
  name: string,
  scalar: ScalarResult,
  source: ProvenanceInput['source'] = 'condition'
): ProvenanceInput[] {
  return scalar.status === 'available'
    ? [{ name, value: scalar.value, unit: scalar.unit, source }]
    : [];
}

function catalogueInputs(model: AircraftModel): ProvenanceInput[] {
  return model.inputs.map((input) => ({
    name: input.name,
    value: input.value,
    unit: input.unit,
    source: input.source,
    recordId: input.recordId,
    recordVersion: input.recordVersion
  }));
}

function buildProvenance(
  model: AircraftModel,
  condition: FlightCondition,
  values: {
    atmosphere: EngineeringAnalysis['atmosphere'];
    mass: EngineeringAnalysis['mass'];
    aerodynamics: EngineeringAnalysis['aerodynamics'];
    propulsion: EngineeringAnalysis['propulsion'];
    forceBalance: EngineeringAnalysis['forceBalance'];
  }
): CalculationProvenance[] {
  const bodyMassInputs = model.bodies
    .filter((body) => isFiniteNumber(body.massKg))
    .map((body) => ({
      name: body.id,
      value: body.massKg,
      unit: 'kg',
      source: 'configuration' as const
    }));

  const bodyMoments = model.bodies.flatMap((body) =>
    isFiniteNumber(body.massKg)
      ? [
          {
            name: `${body.id} position`,
            value: `${body.positionM.x}, ${body.positionM.y}, ${body.positionM.z}`,
            unit: 'm',
            source: 'configuration' as const
          }
        ]
      : []
  );

  const modelInputs = catalogueInputs(model);

  return [
    {
      id: 'atmosphere',
      label: 'International Standard Atmosphere',
      equation:
        'T = T₀ − Lh; p = p₀ (T/T₀)^(g/(LR)); ρ = p/(RT); a = √(γRT)',
      inputs: [conditionInput('altitude', condition.altitudeM, 'm')],
      assumptionIds: []
    },
    {
      id: 'mass',
      label: 'Total mass',
      equation: 'm_total = Σ m_i',
      inputs: bodyMassInputs,
      assumptionIds: ['dry-component-mass']
    },
    {
      id: 'weight',
      label: 'Weight',
      equation: 'W = m_total · g',
      inputs: [
        ...scalarInput('total mass', values.mass.totalMassKg, 'configuration'),
        conditionInput('standard gravity', 9.80665, 'm/s²')
      ],
      assumptionIds: ['standard-gravity']
    },
    {
      id: 'centre-of-gravity',
      label: 'Centre of gravity',
      equation: 'x_cg = Σ m_i x_i / Σ m_i (likewise y and z)',
      inputs: [...bodyMassInputs, ...bodyMoments],
      assumptionIds: ['dry-component-mass']
    },
    {
      id: 'lift',
      label: 'Lift',
      equation: 'L = ½ ρ V² S C_L',
      inputs: [
        ...scalarInput('air density', values.atmosphere.densityKgM3, 'condition'),
        conditionInput('airspeed', condition.airspeedMs, 'm/s'),
        conditionInput('angle of attack', condition.angleOfAttackDeg, '°'),
        ...scalarInput('lift coefficient', values.aerodynamics.liftCoefficient, 'model'),
        ...modelInputs.filter((entry) => entry.name === 'surfaceArea')
      ],
      assumptionIds: ['thin-airfoil-lift-slope', 'symmetric-zero-lift-angle']
    },
    {
      id: 'drag',
      label: 'Drag',
      equation: 'D = ½ ρ V² S (C_D0 + C_L²/(π A e))',
      inputs: [
        ...scalarInput('air density', values.atmosphere.densityKgM3, 'condition'),
        conditionInput('airspeed', condition.airspeedMs, 'm/s'),
        ...scalarInput('drag coefficient', values.aerodynamics.dragCoefficient, 'model'),
        ...modelInputs.filter((entry) =>
          ['surfaceArea', 'zeroLiftDragCoefficient', 'aspectRatio'].includes(entry.name)
        )
      ],
      assumptionIds: ['oswald-efficiency']
    },
    {
      id: 'thrust',
      label: 'Thrust',
      equation: 'T = throttle · Σ T_max,i',
      inputs: [
        conditionInput('throttle', condition.throttle, '1'),
        ...modelInputs.filter((entry) => entry.name === 'maxThrust')
      ],
      assumptionIds: ['static-thrust']
    },
    {
      id: 'fuel-flow',
      label: 'Fuel flow',
      equation: 'ṁ = throttle · Σ SFC_i · T_max,i',
      inputs: [
        conditionInput('throttle', condition.throttle, '1'),
        ...modelInputs.filter((entry) =>
          ['maxThrust', 'specificFuelConsumption'].includes(entry.name)
        )
      ],
      assumptionIds: ['static-thrust']
    },
    {
      id: 'force-balance',
      label: 'Force balance',
      equation: 'ΔF_x = T − D; ΔF_z = L − W',
      inputs: [
        ...scalarInput('thrust', values.propulsion.thrustN),
        ...scalarInput('drag', values.aerodynamics.dragN),
        ...scalarInput('lift', values.aerodynamics.liftN),
        ...scalarInput('weight', values.mass.weightN)
      ],
      assumptionIds: ['static-thrust']
    },
    {
      id: 'ratios',
      label: 'Performance ratios',
      equation: 'L/W; T/W; L/D',
      inputs: [
        ...scalarInput('lift', values.aerodynamics.liftN),
        ...scalarInput('drag', values.aerodynamics.dragN),
        ...scalarInput('thrust', values.propulsion.thrustN),
        ...scalarInput('weight', values.mass.weightN)
      ],
      assumptionIds: []
    },
    {
      id: 'specific-excess-power',
      label: 'Specific excess power',
      equation: 'P_s = (T − D) · V / W',
      inputs: [
        ...scalarInput('thrust', values.propulsion.thrustN),
        ...scalarInput('drag', values.aerodynamics.dragN),
        conditionInput('airspeed', condition.airspeedMs, 'm/s'),
        ...scalarInput('weight', values.mass.weightN)
      ],
      assumptionIds: ['static-thrust']
    }
  ];
}

function analyseModel(model: AircraftModel, condition: FlightCondition): EngineeringAnalysis {
  const issues: EngineeringIssue[] = [...model.issues];

  if (!isFiniteNumber(condition.airspeedMs) || condition.airspeedMs < 0) {
    issues.push(
      issue('invalid-airspeed', 'error', 'Airspeed must be a finite, non-negative value in m/s.')
    );
  }

  if (!isFiniteNumber(condition.angleOfAttackDeg)) {
    issues.push(
      issue('invalid-angle-of-attack', 'error', 'Angle of attack must be a finite number of degrees.')
    );
  }

  const atmosphere = standardAtmosphere(condition.altitudeM);
  let densityKgM3: ScalarResult;
  let temperatureK: ScalarResult;
  let pressurePa: ScalarResult;
  let speedOfSoundMs: ScalarResult;

  if (atmosphere.ok) {
    densityKgM3 = withProvenance(
      available(atmosphere.state.densityKgM3, 'kg/m³'),
      'atmosphere'
    );
    temperatureK = withProvenance(
      available(atmosphere.state.temperatureK, 'K'),
      'atmosphere'
    );
    pressurePa = withProvenance(available(atmosphere.state.pressurePa, 'Pa'), 'atmosphere');
    speedOfSoundMs = withProvenance(
      available(atmosphere.state.speedOfSoundMs, 'm/s'),
      'atmosphere'
    );
  } else {
    issues.push(atmosphere.issue);
    densityKgM3 = withProvenance(
      unavailable('kg/m³', atmosphere.issue.message),
      'atmosphere'
    );
    temperatureK = withProvenance(unavailable('K', atmosphere.issue.message), 'atmosphere');
    pressurePa = withProvenance(unavailable('Pa', atmosphere.issue.message), 'atmosphere');
    speedOfSoundMs = withProvenance(
      unavailable('m/s', atmosphere.issue.message),
      'atmosphere'
    );
  }

  const massResult = evaluateMassProperties(model.bodies);
  issues.push(...massResult.issues);

  const mass = {
    totalMassKg: withProvenance(massResult.totalMassKg, 'mass'),
    weightN: withProvenance(massResult.weightN, 'weight'),
    centreOfGravityM: {
      x: withProvenance(massResult.centreOfGravityM.x, 'centre-of-gravity'),
      y: withProvenance(massResult.centreOfGravityM.y, 'centre-of-gravity'),
      z: withProvenance(massResult.centreOfGravityM.z, 'centre-of-gravity')
    }
  };

  let aerodynamics: EngineeringAnalysis['aerodynamics'];

  if (!model.wing) {
    aerodynamics = {
      dynamicPressurePa: withProvenance(
        unavailable('Pa', 'Wing data is unavailable.'),
        'lift'
      ),
      liftCoefficient: withProvenance(
        unavailable('1', 'Wing data is unavailable.'),
        'lift'
      ),
      liftN: withProvenance(unavailable('N', 'Wing data is unavailable.'), 'lift'),
      dragCoefficient: withProvenance(
        unavailable('1', 'Wing data is unavailable.'),
        'drag'
      ),
      dragN: withProvenance(unavailable('N', 'Wing data is unavailable.'), 'drag')
    };
  } else {
    const aero = evaluateAerodynamics({
      wing: model.wing,
      densityKgM3: densityKgM3.status === 'available' ? densityKgM3.value : Number.NaN,
      airspeedMs: condition.airspeedMs,
      angleOfAttackDeg: condition.angleOfAttackDeg
    });

    issues.push(
      ...aero.issues.filter(
        (entry) => !(densityKgM3.status === 'unavailable' && entry.code === 'invalid-air-density')
      )
    );

    aerodynamics = {
      dynamicPressurePa: withProvenance(aero.dynamicPressurePa, 'lift'),
      liftCoefficient: withProvenance(aero.liftCoefficient, 'lift'),
      liftN: withProvenance(aero.liftN, 'lift'),
      dragCoefficient: withProvenance(aero.dragCoefficient, 'drag'),
      dragN: withProvenance(aero.dragN, 'drag')
    };
  }

  const propulsionResult = evaluatePropulsion(model.engines, condition.throttle);
  issues.push(...propulsionResult.issues);

  const propulsion = {
    thrustN: withProvenance(propulsionResult.thrustN, 'thrust'),
    fuelFlowKgS: withProvenance(propulsionResult.fuelFlowKgS, 'fuel-flow')
  };

  const balanceResult = evaluateForceBalance({
    liftN: aerodynamics.liftN,
    dragN: aerodynamics.dragN,
    weightN: mass.weightN,
    thrustN: propulsion.thrustN,
    airspeedMs: condition.airspeedMs
  });
  issues.push(...balanceResult.issues);

  const forceBalance = {
    netLongitudinalForceN: withProvenance(
      balanceResult.netLongitudinalForceN,
      'force-balance'
    ),
    netVerticalForceN: withProvenance(balanceResult.netVerticalForceN, 'force-balance'),
    liftToWeight: withProvenance(balanceResult.liftToWeight, 'ratios'),
    thrustToWeight: withProvenance(balanceResult.thrustToWeight, 'ratios'),
    liftToDrag: withProvenance(balanceResult.liftToDrag, 'ratios'),
    specificExcessPowerWkg: withProvenance(
      balanceResult.specificExcessPowerWkg,
      'specific-excess-power'
    )
  };

  const unique = uniqueIssues(issues);

  return {
    status: analysisStatus(unique),
    condition,
    atmosphere: { densityKgM3, temperatureK, pressurePa, speedOfSoundMs },
    mass,
    aerodynamics,
    propulsion,
    forceBalance,
    issues: unique,
    provenance: buildProvenance(model, condition, {
      atmosphere: { densityKgM3, temperatureK, pressurePa, speedOfSoundMs },
      mass,
      aerodynamics,
      propulsion,
      forceBalance
    }),
    assumptions: model.assumptions
  };
}

export function analyseAircraft(
  model: AircraftModel,
  condition: FlightCondition = NOMINAL_CONDITION
): EngineeringAnalysis {
  return analyseModel(model, condition);
}

export function analyseConfiguration(
  configuration: AircraftConfiguration,
  catalogue: readonly CatalogueRecord[],
  condition: FlightCondition = NOMINAL_CONDITION
): EngineeringAnalysis {
  return analyseModel(buildAircraftModel(configuration, catalogue), condition);
}
