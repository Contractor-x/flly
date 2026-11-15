import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_CATALOGUE, createInitialAircraft } from '../src/data/seedCatalogue.ts';
import { checkCompatibility } from '../src/domain/compatibility.ts';

const NOW = '2026-01-01T00:00:00.000Z';

interface MutableConfiguration {
  components: Array<{
    instanceId: string;
    componentId: string;
    catalogueVersion: string;
    category: string;
    name: string;
    mass: { value: number; unit: string };
    position: { x: number; y: number; z: number };
    attachment?: { parentInstanceId: string; interfaceId: string; kind: string };
    overrides?: Array<{
      parameter: string;
      originalValue: unknown;
      overrideValue: unknown;
      unit?: string;
      reason: string;
      createdAt: string;
    }>;
  }>;
}

function baseline() {
  return createInitialAircraft(NOW);
}

function mutable(): MutableConfiguration {
  return JSON.parse(JSON.stringify(baseline()));
}

function codes(
  report: ReturnType<typeof checkCompatibility>
): string[] {
  return report.issues.map((issue) => issue.code);
}

test('baseline configuration is compatible', () => {
  const report = checkCompatibility(baseline(), SEED_CATALOGUE);

  assert.deepEqual(report.issues, []);
  assert.equal(report.errors, 0);
  assert.equal(report.warnings, 0);
  assert.equal(report.isCompatible, true);
});

test('checks do not mutate the configuration', () => {
  const configuration = baseline();
  const before = JSON.stringify(configuration);

  checkCompatibility(configuration, SEED_CATALOGUE);

  assert.equal(JSON.stringify(configuration), before);
});

test('a missing catalogue record is an error with an explanation', () => {
  const configuration = mutable();
  const engine = configuration.components.find(
    (entry) => entry.instanceId === 'inst-engine-port'
  );
  assert.ok(engine);
  engine.componentId = 'engine-that-does-not-exist';

  const report = checkCompatibility(configuration, SEED_CATALOGUE);
  const issue = report.issues.find((entry) => entry.code === 'missing-catalogue-record');

  assert.ok(issue);
  assert.equal(issue.severity, 'error');
  assert.match(issue.detail, /engine-that-does-not-exist/);
  assert.equal(report.isCompatible, false);
});

test('catalogue version drift warns but stays compatible', () => {
  const configuration = mutable();
  const wing = configuration.components.find((entry) => entry.instanceId === 'inst-wing');
  assert.ok(wing);
  wing.catalogueVersion = '0.9.0';

  const report = checkCompatibility(configuration, SEED_CATALOGUE);
  const issue = report.issues.find((entry) => entry.code === 'catalogue-version-drift');

  assert.ok(issue);
  assert.equal(issue.severity, 'warning');
  assert.equal(issue.instanceId, 'inst-wing');
  assert.match(issue.detail, /0\.9\.0/);
  assert.match(issue.detail, /1\.1\.0/);
  assert.equal(report.isCompatible, true);
});

test('a part attached to a removed parent is an orphan error', () => {
  const configuration = mutable();
  configuration.components = configuration.components.filter(
    (entry) => entry.instanceId !== 'inst-fuselage'
  );

  const report = checkCompatibility(configuration, SEED_CATALOGUE);
  const orphans = report.issues.filter((entry) => entry.code === 'orphan-attachment');

  assert.ok(orphans.length >= 5);
  assert.ok(orphans.every((entry) => entry.severity === 'error'));
  assert.ok(codes(report).includes('no-fuselage'));
  assert.equal(report.isCompatible, false);
});

test('an attachment to a missing interface is an error', () => {
  const configuration = mutable();
  const gear = configuration.components.find((entry) => entry.instanceId === 'inst-gear-nose');
  assert.ok(gear?.attachment);
  if (gear?.attachment) {
    gear.attachment.interfaceId = 'fuse-nose-gear-missing';
  }

  const report = checkCompatibility(configuration, SEED_CATALOGUE);
  const issue = report.issues.find(
    (entry) => entry.code === 'missing-attachment-interface'
  );

  assert.ok(issue);
  assert.equal(issue.severity, 'error');
  assert.match(issue.detail, /fuse-nose-gear-missing/);
});

test('two parts on one interface produce warnings on both parts', () => {
  const configuration = mutable();
  const engine = configuration.components.find(
    (entry) => entry.instanceId === 'inst-engine-port'
  );
  assert.ok(engine?.attachment);

  configuration.components.push({
    ...JSON.parse(JSON.stringify(engine)),
    instanceId: 'inst-engine-duplicate',
    name: 'Duplicate engine'
  });

  const report = checkCompatibility(configuration, SEED_CATALOGUE);
  const shared = report.issues.filter((entry) => entry.code === 'shared-attachment');

  assert.equal(shared.length, 2);
  assert.ok(shared.every((entry) => entry.severity === 'warning'));
  assert.equal(report.isCompatible, true);
});

test('unsupported and unit-mismatched overrides are errors', () => {
  const configuration = mutable();
  const wing = configuration.components.find((entry) => entry.instanceId === 'inst-wing');
  assert.ok(wing);

  wing.overrides = [
    {
      parameter: 'surfaceArea',
      originalValue: { value: 24.1, unit: 'm²' },
      overrideValue: { value: 260, unit: 'ft²' },
      unit: 'ft²',
      reason: 'Imperial units by mistake',
      createdAt: NOW
    },
    {
      parameter: 'warpFactor',
      originalValue: 1,
      overrideValue: 9,
      reason: 'Not a real parameter',
      createdAt: NOW
    }
  ];

  const report = checkCompatibility(configuration, SEED_CATALOGUE);

  const unitIssue = report.issues.find((entry) => entry.code === 'override-unit-mismatch');
  assert.ok(unitIssue);
  assert.equal(unitIssue.severity, 'error');

  const unsupported = report.issues.find((entry) => entry.code === 'unsupported-override');
  assert.ok(unsupported);
  assert.equal(unsupported.severity, 'error');
  assert.equal(report.isCompatible, false);
});

test('an override identical to the catalogue value is noted as ineffective', () => {
  const configuration = mutable();
  const wing = configuration.components.find((entry) => entry.instanceId === 'inst-wing');
  assert.ok(wing);

  wing.overrides = [
    {
      parameter: 'aspectRatio',
      originalValue: 7.2,
      overrideValue: 7.2,
      reason: 'No-op',
      createdAt: NOW
    }
  ];

  const report = checkCompatibility(configuration, SEED_CATALOGUE);
  assert.ok(report.issues.some((entry) => entry.code === 'ineffective-override'));
  assert.equal(report.isCompatible, true);
});

test('multiple fuselages are a warning, not an error', () => {
  const configuration = mutable();
  const fuselage = configuration.components.find(
    (entry) => entry.instanceId === 'inst-fuselage'
  );
  assert.ok(fuselage);

  configuration.components.push({
    ...JSON.parse(JSON.stringify(fuselage)),
    instanceId: 'inst-fuselage-2',
    attachment: undefined
  });

  const report = checkCompatibility(configuration, SEED_CATALOGUE);
  const issue = report.issues.find((entry) => entry.code === 'multiple-fuselages');

  assert.ok(issue);
  assert.equal(issue.severity, 'warning');
  assert.match(issue.detail, /2 fuselages/);
  assert.equal(report.isCompatible, true);
});

test('a configuration without wings warns that flight results will not apply', () => {
  const configuration = mutable();
  configuration.components = configuration.components.filter(
    (entry) => entry.instanceId !== 'inst-wing'
  );

  const report = checkCompatibility(configuration, SEED_CATALOGUE);
  const issue = report.issues.find(
    (entry) => entry.code === 'missing-lifting-surface'
  );

  assert.ok(issue);
  assert.equal(issue.severity, 'warning');
  assert.match(issue.detail, /fixed reference wing area/);
});

test('issues can be filtered to one instance', () => {
  const configuration = mutable();
  const wing = configuration.components.find((entry) => entry.instanceId === 'inst-wing');
  assert.ok(wing);
  wing.catalogueVersion = '0.8.0';

  const report = checkCompatibility(configuration, SEED_CATALOGUE);

  assert.ok(report.forInstance('inst-wing').some((entry) => entry.code === 'catalogue-version-drift'));
  assert.deepEqual(report.forInstance('inst-fuselage'), []);
});
