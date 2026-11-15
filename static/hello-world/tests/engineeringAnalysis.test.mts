import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { AircraftConfiguration } from '../src/types/aerospace.ts';
import { SEED_CATALOGUE, createInitialAircraft } from '../src/data/seedCatalogue.ts';
import {
  NOMINAL_CONDITION,
  analyseAircraft,
  analyseConfiguration,
  buildAircraftModel
} from '../src/engine/engineering/index.ts';
import { STANDARD_GRAVITY } from '../src/engine/engineering/constants.ts';

function close(actual: number, expected: number, tolerance = 1e-6): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

function baseline(): AircraftConfiguration {
  return structuredClone(createInitialAircraft('2026-01-01T00:00:00.000Z'));
}

function withoutCategory(
  configuration: AircraftConfiguration,
  category: AircraftConfiguration['components'][number]['category']
): AircraftConfiguration {
  return {
    ...configuration,
    components: configuration.components.filter((item) => item.category !== category)
  };
}

function withComponentId(
  configuration: AircraftConfiguration,
  instanceId: string,
  componentId: string
): AircraftConfiguration {
  return {
    ...configuration,
    components: configuration.components.map((item) =>
      item.instanceId === instanceId ? { ...item, componentId } : item
    )
  };
}

function componentOf(
  configuration: AircraftConfiguration,
  category: AircraftConfiguration['components'][number]['category']
) {
  const found = configuration.components.find((item) => item.category === category);
  assert.ok(found, `expected a ${category} component in the baseline`);
  return found;
}

test('the seed baseline analyses cleanly at the nominal condition', () => {
  const analysis = analyseConfiguration(baseline(), SEED_CATALOGUE);

  assert.equal(analysis.status, 'ok');
  assert.deepEqual(analysis.issues, []);
  assert.deepEqual(analysis.condition, NOMINAL_CONDITION);

  assert.equal(analysis.mass.totalMassKg.status, 'available');
  if (analysis.mass.totalMassKg.status === 'available') {
    close(analysis.mass.totalMassKg.value, 2970, 1e-9);
  }

  assert.equal(analysis.mass.weightN.status, 'available');
  if (analysis.mass.weightN.status === 'available') {
    close(analysis.mass.weightN.value, 2970 * STANDARD_GRAVITY, 1e-9);
  }

  assert.equal(analysis.aerodynamics.liftN.status, 'available');
  assert.equal(analysis.aerodynamics.dragN.status, 'available');
  assert.equal(analysis.propulsion.thrustN.status, 'available');
  if (analysis.propulsion.thrustN.status === 'available') {
    close(analysis.propulsion.thrustN.value, 27000, 1e-9);
  }

  assert.equal(analysis.atmosphere.densityKgM3.status, 'available');
  if (analysis.atmosphere.densityKgM3.status === 'available') {
    close(analysis.atmosphere.densityKgM3.value, 1.225, 1e-5);
  }
});

test('lift and drag at the nominal condition match hand calculation', () => {
  const analysis = analyseConfiguration(baseline(), SEED_CATALOGUE);
  const density = 1.225;
  const speed = 75;
  const area = 24.1;
  const liftCoefficient = (2 * Math.PI * 4 * Math.PI) / 180;
  const dragCoefficient =
    0.021 + (liftCoefficient * liftCoefficient) / (Math.PI * 7.2 * 0.85);
  const dynamicPressure = 0.5 * density * speed * speed;

  assert.equal(analysis.aerodynamics.dynamicPressurePa.status, 'available');
  if (analysis.aerodynamics.dynamicPressurePa.status === 'available') {
    // The ISA density is computed from R = 287.05287, so it is 1.225 to
    // within about 1e-7 kg/m³ rather than exactly 1.225.
    close(analysis.aerodynamics.dynamicPressurePa.value, dynamicPressure, 1e-4);
  }

  if (
    analysis.aerodynamics.liftN.status === 'available' &&
    analysis.aerodynamics.dragN.status === 'available'
  ) {
    close(
      analysis.aerodynamics.liftN.value,
      dynamicPressure * area * liftCoefficient,
      1e-3
    );
    close(analysis.aerodynamics.dragN.value, dynamicPressure * area * dragCoefficient, 1e-3);
  } else {
    assert.fail('lift and drag should be available');
  }
});

test('force balance and specific excess power follow their definitions', () => {
  const analysis = analyseConfiguration(baseline(), SEED_CATALOGUE);

  const lift = analysis.aerodynamics.liftN;
  const drag = analysis.aerodynamics.dragN;
  const thrust = analysis.propulsion.thrustN;
  const weight = analysis.mass.weightN;

  assert.equal(lift.status, 'available');
  assert.equal(drag.status, 'available');
  assert.equal(thrust.status, 'available');
  assert.equal(weight.status, 'available');

  if (
    lift.status === 'available' &&
    drag.status === 'available' &&
    thrust.status === 'available' &&
    weight.status === 'available'
  ) {
    const netLongitudinal = analysis.forceBalance.netLongitudinalForceN;
    const netVertical = analysis.forceBalance.netVerticalForceN;
    const liftToWeight = analysis.forceBalance.liftToWeight;
    const thrustToWeight = analysis.forceBalance.thrustToWeight;
    const liftToDrag = analysis.forceBalance.liftToDrag;
    const sep = analysis.forceBalance.specificExcessPowerWkg;

    assert.equal(netLongitudinal.status, 'available');
    assert.equal(netVertical.status, 'available');
    assert.equal(liftToWeight.status, 'available');
    assert.equal(thrustToWeight.status, 'available');
    assert.equal(liftToDrag.status, 'available');
    assert.equal(sep.status, 'available');

    if (
      netLongitudinal.status === 'available' &&
      netVertical.status === 'available' &&
      liftToWeight.status === 'available' &&
      thrustToWeight.status === 'available' &&
      liftToDrag.status === 'available' &&
      sep.status === 'available'
    ) {
      close(netLongitudinal.value, thrust.value - drag.value, 1e-9);
      close(netVertical.value, lift.value - weight.value, 1e-9);
      close(liftToWeight.value, lift.value / weight.value, 1e-12);
      close(thrustToWeight.value, thrust.value / weight.value, 1e-12);
      close(liftToDrag.value, lift.value / drag.value, 1e-12);
      close(
        sep.value,
        ((thrust.value - drag.value) * analysis.condition.airspeedMs) / weight.value,
        1e-9
      );
    }
  }
});

test('every available scalar carries provenance to a described calculation', () => {
  const analysis = analyseConfiguration(baseline(), SEED_CATALOGUE);
  const ids = new Set(analysis.provenance.map((entry) => entry.id));

  analysis.provenance.forEach((entry) => {
    assert.ok(entry.label.length > 0, `${entry.id} needs a label`);
    assert.ok(entry.equation.length > 0, `${entry.id} needs an equation`);
  });

  const scalars = [
    analysis.atmosphere.densityKgM3,
    analysis.atmosphere.temperatureK,
    analysis.atmosphere.pressurePa,
    analysis.atmosphere.speedOfSoundMs,
    analysis.mass.totalMassKg,
    analysis.mass.weightN,
    analysis.mass.centreOfGravityM.x,
    analysis.mass.centreOfGravityM.y,
    analysis.mass.centreOfGravityM.z,
    analysis.aerodynamics.dynamicPressurePa,
    analysis.aerodynamics.liftCoefficient,
    analysis.aerodynamics.liftN,
    analysis.aerodynamics.dragCoefficient,
    analysis.aerodynamics.dragN,
    analysis.propulsion.thrustN,
    analysis.propulsion.fuelFlowKgS,
    analysis.forceBalance.netLongitudinalForceN,
    analysis.forceBalance.netVerticalForceN,
    analysis.forceBalance.liftToWeight,
    analysis.forceBalance.thrustToWeight,
    analysis.forceBalance.liftToDrag,
    analysis.forceBalance.specificExcessPowerWkg
  ];

  scalars.forEach((scalar) => {
    assert.equal(scalar.status, 'available');
    assert.ok(scalar.provenanceId, 'available scalar needs a provenanceId');
    assert.ok(ids.has(scalar.provenanceId as string));
  });
});

test('the model states every assumption it relies on', () => {
  const analysis = analyseConfiguration(baseline(), SEED_CATALOGUE);
  const assumptionIds = analysis.assumptions.map((entry) => entry.id);

  [
    'thin-airfoil-lift-slope',
    'symmetric-zero-lift-angle',
    'oswald-efficiency',
    'static-thrust',
    'dry-component-mass',
    'standard-gravity'
  ].forEach((id) => {
    assert.ok(assumptionIds.includes(id), `missing assumption ${id}`);
  });

  analysis.assumptions.forEach((entry) => {
    assert.ok(entry.statement.length > 0);
    assert.ok(entry.basis.length > 0);
  });
});

test('provenance inputs come from the catalogue with record versions', () => {
  const analysis = analyseConfiguration(baseline(), SEED_CATALOGUE);
  const thrust = analysis.provenance.find((entry) => entry.id === 'thrust');
  assert.ok(thrust);

  const rating = thrust?.inputs.find((entry) => entry.name === 'maxThrust');
  assert.ok(rating);
  assert.equal(rating?.source, 'catalogue');
  assert.equal(rating?.recordId, 'engine-turbofan-tf50');
  assert.equal(rating?.recordVersion, '1.0.1');
  close(typeof rating?.value === 'number' ? rating.value : Number.NaN, 45000, 1e-9);
});

test('zero airspeed yields a real zero lift, not an unavailable value', () => {
  const analysis = analyseConfiguration(baseline(), SEED_CATALOGUE, {
    ...NOMINAL_CONDITION,
    airspeedMs: 0
  });

  assert.equal(analysis.aerodynamics.liftN.status, 'available');
  if (analysis.aerodynamics.liftN.status === 'available') {
    assert.equal(analysis.aerodynamics.liftN.value, 0);
  }
  assert.equal(analysis.aerodynamics.dragN.status, 'available');
  if (analysis.aerodynamics.dragN.status === 'available') {
    assert.equal(analysis.aerodynamics.dragN.value, 0);
  }
  assert.equal(analysis.forceBalance.specificExcessPowerWkg.status, 'available');
});

test('a configuration with no wing reports a blocking issue and no lift', () => {
  const configuration = withoutCategory(baseline(), 'wings');
  const analysis = analyseConfiguration(configuration, SEED_CATALOGUE);

  assert.equal(analysis.status, 'invalid');
  assert.ok(analysis.issues.some((entry) => entry.code === 'no-wing' && entry.severity === 'error'));
  assert.equal(analysis.aerodynamics.liftN.status, 'unavailable');
  assert.equal(analysis.aerodynamics.dragN.status, 'unavailable');
  assert.equal(analysis.forceBalance.netVerticalForceN.status, 'unavailable');

  if (analysis.aerodynamics.liftN.status === 'unavailable') {
    assert.match(analysis.aerodynamics.liftN.reason, /Wing/);
  }
});

test('a configuration with no engine is partial, not silently zero-thrust', () => {
  const configuration = withoutCategory(baseline(), 'engines');
  const analysis = analyseConfiguration(configuration, SEED_CATALOGUE);

  assert.equal(analysis.status, 'partial');
  assert.ok(
    analysis.issues.some((entry) => entry.code === 'no-engine' && entry.severity === 'warning')
  );
  assert.equal(analysis.propulsion.thrustN.status, 'unavailable');
  assert.equal(analysis.forceBalance.thrustToWeight.status, 'unavailable');
  assert.equal(analysis.forceBalance.netLongitudinalForceN.status, 'unavailable');

  if (analysis.propulsion.thrustN.status === 'unavailable') {
    assert.match(analysis.propulsion.thrustN.reason, /No engine/);
  }
});

test('an instance pointing at an unloaded record is an error', () => {
  const configuration = withComponentId(baseline(), 'inst-wing', 'wing-not-loaded');
  const analysis = analyseConfiguration(configuration, SEED_CATALOGUE);

  assert.equal(analysis.status, 'invalid');
  assert.ok(
    analysis.issues.some(
      (entry) => entry.code === 'missing-catalogue-record' && entry.severity === 'error'
    )
  );
  assert.equal(analysis.aerodynamics.liftN.status, 'unavailable');
});

test('multiple wings use the first wing and report the assumption', () => {
  const configuration = baseline();
  const wing = componentOf(configuration, 'wings');
  const duplicate = {
    ...structuredClone(wing),
    instanceId: 'inst-wing-secondary',
    name: `${wing.name} · 2`
  };

  const analysis = analyseConfiguration(
    { ...configuration, components: [...configuration.components, duplicate] },
    SEED_CATALOGUE
  );

  assert.equal(analysis.status, 'partial');
  assert.ok(
    analysis.issues.some(
      (entry) => entry.code === 'multiple-wings' && entry.severity === 'warning'
    )
  );
  assert.equal(analysis.aerodynamics.liftN.status, 'available');
});

test('a turboprop is not converted into thrust by assumption', () => {
  const configuration = withComponentId(baseline(), 'inst-engine-port', 'engine-turboprop-tp12');
  const analysis = analyseConfiguration(configuration, SEED_CATALOGUE);

  assert.equal(analysis.propulsion.thrustN.status, 'unavailable');
  assert.equal(analysis.status, 'invalid');
  assert.ok(
    analysis.issues.some(
      (entry) => entry.code === 'shaft-power-not-modelled' && entry.severity === 'warning'
    )
  );
  assert.ok(
    analysis.issues.some(
      (entry) => entry.code === 'missing-thrust-rating' && entry.severity === 'error'
    )
  );
});

test('a mass with an incompatible unit is rejected, not coerced', () => {
  const configuration = baseline();
  const components = configuration.components.map((item) =>
    item.instanceId === 'inst-wing'
      ? { ...item, mass: { value: 1200, unit: 'furlong' } }
      : item
  );

  const analysis = analyseConfiguration({ ...configuration, components }, SEED_CATALOGUE);

  assert.equal(analysis.status, 'invalid');
  assert.ok(
    analysis.issues.some(
      (entry) => entry.code === 'invalid-mass-unit' && entry.severity === 'error'
    )
  );
  assert.equal(analysis.mass.totalMassKg.status, 'unavailable');
  assert.equal(analysis.mass.weightN.status, 'unavailable');
});

test('altitude outside the troposphere blocks atmosphere-derived forces', () => {
  const analysis = analyseConfiguration(baseline(), SEED_CATALOGUE, {
    ...NOMINAL_CONDITION,
    altitudeM: 15000
  });

  assert.equal(analysis.status, 'invalid');
  assert.equal(analysis.atmosphere.densityKgM3.status, 'unavailable');
  assert.equal(analysis.aerodynamics.liftN.status, 'unavailable');
  assert.ok(
    analysis.issues.some((entry) => entry.code === 'altitude-above-troposphere')
  );
});

test('invalid condition values are reported as structured errors', () => {
  const negative = analyseConfiguration(baseline(), SEED_CATALOGUE, {
    ...NOMINAL_CONDITION,
    airspeedMs: -10
  });
  assert.equal(negative.status, 'invalid');
  assert.ok(negative.issues.some((entry) => entry.code === 'invalid-airspeed'));

  const throttle = analyseConfiguration(baseline(), SEED_CATALOGUE, {
    ...NOMINAL_CONDITION,
    throttle: 1.5
  });
  assert.equal(throttle.status, 'invalid');
  assert.ok(throttle.issues.some((entry) => entry.code === 'invalid-throttle'));
});

test('a duplicated instance ID is rejected', () => {
  const configuration = baseline();
  const wing = componentOf(configuration, 'wings');
  const analysis = analyseConfiguration(
    { ...configuration, components: [...configuration.components, structuredClone(wing)] },
    SEED_CATALOGUE
  );

  assert.equal(analysis.status, 'invalid');
  assert.ok(
    analysis.issues.some(
      (entry) => entry.code === 'duplicate-instance-id' && entry.severity === 'error'
    )
  );
});

test('identical input and condition produce identical output', () => {
  const configuration = baseline();
  const catalogue = structuredClone(SEED_CATALOGUE);

  assert.deepEqual(
    analyseConfiguration(configuration, catalogue),
    analyseConfiguration(configuration, catalogue)
  );
});

test('the analysis does not mutate its configuration or catalogue', () => {
  const configuration = baseline();
  const catalogue = structuredClone(SEED_CATALOGUE);
  const configSnapshot = JSON.parse(JSON.stringify(configuration));
  const catalogueSnapshot = JSON.parse(JSON.stringify(catalogue));

  analyseConfiguration(configuration, catalogue);

  assert.deepEqual(configuration, configSnapshot);
  assert.deepEqual(catalogue, catalogueSnapshot);
});

test('the model is built without a React or Three.js dependency', () => {
  const directory = fileURLToPath(new URL('../src/engine/engineering/', import.meta.url));
  const files = readdirSync(directory).filter((name) => name.endsWith('.ts'));
  assert.ok(files.length > 0);

  files.forEach((name) => {
    const source = readFileSync(`${directory}${name}`, 'utf8');
    assert.doesNotMatch(source, /from\s+['"]react['"]/, `${name} imports react`);
    assert.doesNotMatch(source, /from\s+['"]three['"]/, `${name} imports three`);
    assert.doesNotMatch(source, /from\s+['"]three\//, `${name} imports three`);
  });
});

test('buildAircraftModel records catalogue inputs in canonical units', () => {
  const model = buildAircraftModel(baseline(), SEED_CATALOGUE);

  const thrust = model.inputs.find((entry) => entry.name === 'maxThrust');
  assert.ok(thrust);
  assert.equal(thrust?.unit, 'N');
  close(thrust?.value ?? Number.NaN, 45000, 1e-9);

  const area = model.inputs.find((entry) => entry.name === 'surfaceArea');
  assert.ok(area);
  assert.equal(area?.unit, 'm²');
  close(area?.value ?? Number.NaN, 24.1, 1e-9);
});

test('analysing a model directly matches analysing its configuration', () => {
  const configuration = baseline();
  const model = buildAircraftModel(configuration, SEED_CATALOGUE);

  assert.deepEqual(
    analyseAircraft(model, NOMINAL_CONDITION),
    analyseConfiguration(configuration, SEED_CATALOGUE, NOMINAL_CONDITION)
  );
});
