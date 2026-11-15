import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_CATALOGUE, createInitialAircraft } from '../src/data/seedCatalogue.ts';
import {
  attachmentKindForCategory,
  findAttachmentInterfaces,
  findPlacement,
  interfaceKey,
  usedAttachmentKeys
} from '../src/domain/attachments.ts';
import { addComponent, computeMassProperties } from '../src/domain/configuration.ts';
import { COMPONENT_CATEGORIES } from '../src/types/aerospace.ts';

const NOW = '2026-01-01T00:00:00.000Z';

function record(id: string) {
  const found = SEED_CATALOGUE.find((entry) => entry.id === id);
  assert.ok(found, `seed record ${id} exists`);
  return found;
}

function emptyConfiguration() {
  return {
    schemaVersion: 1,
    id: 'test-config',
    name: 'Test configuration',
    description: '',
    components: [],
    totalMass: { value: 0, unit: 'kg' },
    centreOfGravity: {
      x: { value: 0, unit: 'm' },
      y: { value: 0, unit: 'm' },
      z: { value: 0, unit: 'm' }
    },
    version: 1,
    createdAt: NOW,
    updatedAt: NOW
  };
}

test('every component category maps to an attachment kind', () => {
  COMPONENT_CATEGORIES.forEach((category) => {
    assert.equal(typeof attachmentKindForCategory(category), 'string');
  });

  assert.equal(attachmentKindForCategory('wings'), 'wing-root');
  assert.equal(attachmentKindForCategory('engines'), 'engine-mount');
  assert.equal(attachmentKindForCategory('avionics'), 'avionics-bay');
});

test('fuselage exposes stable, uniquely identified attachment interfaces', () => {
  const fuselage = record('fuselage-standard-tub');
  const interfaces = fuselage.attachments ?? [];

  assert.ok(interfaces.length >= 6);
  const ids = new Set(interfaces.map((entry) => entry.id));
  assert.equal(ids.size, interfaces.length, 'interface IDs are unique');

  interfaces.forEach((entry) => {
    assert.ok(entry.id.length > 0);
    assert.ok(entry.label.length > 0);
    assert.ok(Number.isFinite(entry.position.x));
  });

  const wingRoots = findAttachmentInterfaces(fuselage, 'wing-root');
  assert.equal(wingRoots.length, 1);
  assert.equal(wingRoots[0].id, 'fuse-wing-carrythrough');
});

test('interface keys distinguish parents with the same interface ID', () => {
  assert.equal(interfaceKey('inst-a', 'fuse-wing'), 'inst-a::fuse-wing');
  assert.notEqual(interfaceKey('inst-a', 'fuse-wing'), interfaceKey('inst-b', 'fuse-wing'));
});

test('placement without a fuselage falls back to a documented default and explains why', () => {
  const placement = findPlacement({
    record: record('wing-naca-0012'),
    configuration: emptyConfiguration(),
    catalogue: SEED_CATALOGUE
  });

  assert.deepEqual(placement.position, { x: 0.5, y: 0.2, z: 0 });
  assert.equal(placement.attachment, undefined);
  assert.match(placement.warning ?? '', /No fuselage parent/);
});

test('placement attaches to a free interface and reports the parent', () => {
  const first = addComponent({
    configuration: emptyConfiguration(),
    record: record('fuselage-standard-tub'),
    catalogue: SEED_CATALOGUE,
    instanceId: 'fuselage',
    now: NOW
  });

  const wing = addComponent({
    configuration: first.configuration,
    record: record('wing-naca-0012'),
    catalogue: SEED_CATALOGUE,
    instanceId: 'wing',
    now: NOW
  });

  assert.deepEqual(wing.instance.attachment, {
    parentInstanceId: 'fuselage',
    interfaceId: 'fuse-wing-carrythrough',
    kind: 'wing-root'
  });
  assert.deepEqual(wing.instance.position, { x: 0.5, y: -0.2, z: 0 });
  assert.equal(wing.warning, undefined);
});

test('two engines fill the port and starboard mounts in order, then share with a warning', () => {
  let configuration = addComponent({
    configuration: emptyConfiguration(),
    record: record('fuselage-standard-tub'),
    catalogue: SEED_CATALOGUE,
    instanceId: 'fuselage',
    now: NOW
  }).configuration;

  const engineRecord = record('engine-turbofan-tf50');
  const port = addComponent({
    configuration,
    record: engineRecord,
    catalogue: SEED_CATALOGUE,
    instanceId: 'engine-port',
    now: NOW
  });
  configuration = port.configuration;

  const starboard = addComponent({
    configuration,
    record: engineRecord,
    catalogue: SEED_CATALOGUE,
    instanceId: 'engine-starboard',
    now: NOW
  });

  assert.equal(port.instance.attachment?.interfaceId, 'fuse-engine-port');
  assert.equal(starboard.instance.attachment?.interfaceId, 'fuse-engine-starboard');
  assert.equal(starboard.warning, undefined);

  const third = addComponent({
    configuration: starboard.configuration,
    record: engineRecord,
    catalogue: SEED_CATALOGUE,
    instanceId: 'engine-third',
    now: NOW
  });

  assert.equal(third.instance.attachment?.interfaceId, 'fuse-engine-port');
  assert.match(third.warning ?? '', /already in use/);
  assert.equal(third.instance.position.z, port.instance.position.z + 1.6);
});

test('used attachment keys track one occupied interface per attached instance', () => {
  const configuration = createInitialAircraft(NOW);
  const used = usedAttachmentKeys(configuration.components);

  assert.equal(used.size, configuration.components.length - 1);
  assert.equal(used.get(interfaceKey('inst-fuselage', 'fuse-wing-carrythrough')), 'inst-wing');
  assert.equal(used.get(interfaceKey('inst-fuselage', 'fuse-engine-port')), 'inst-engine-port');
});

test('baseline assembly attaches every child to a real parent interface', () => {
  const configuration = createInitialAircraft(NOW);
  const byId = new Map(configuration.components.map((entry) => [entry.instanceId, entry]));
  const occupied = new Set<string>();

  configuration.components.forEach((instance) => {
    if (instance.category === 'fuselage') {
      assert.equal(instance.attachment, undefined);
      return;
    }

    assert.ok(instance.attachment, `${instance.name} is attached`);
    const parent = byId.get(instance.attachment?.parentInstanceId ?? '');
    assert.ok(parent, `${instance.name} has a parent instance`);
    assert.equal(parent?.category, 'fuselage');

    const parentRecord = record(parent?.componentId ?? '');
    const attachment = parentRecord.attachments?.find(
      (entry) => entry.id === instance.attachment?.interfaceId
    );
    assert.ok(attachment, `${instance.name} references a real interface`);

    const key = interfaceKey(
      instance.attachment?.parentInstanceId ?? '',
      instance.attachment?.interfaceId ?? ''
    );
    assert.equal(occupied.has(key), false, `${instance.name} has a unique interface`);
    occupied.add(key);
  });
});

test('baseline mass properties are computed from the assembled instances', () => {
  const configuration = createInitialAircraft(NOW);
  const expected = computeMassProperties(configuration.components);

  assert.deepEqual(configuration.totalMass, expected.totalMass);
  assert.deepEqual(configuration.centreOfGravity, expected.centreOfGravity);
  assert.equal(configuration.version, 1);
  assert.equal(configuration.schemaVersion, 1);
});
