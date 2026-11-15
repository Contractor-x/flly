import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_CATALOGUE } from '../src/data/seedCatalogue.ts';
import {
  DEFAULT_CATALOGUE_PAGE_SIZE,
  MAX_CATALOGUE_PAGE_SIZE,
  searchCatalogue
} from '../src/domain/catalogue.ts';
import { isQuantity } from '../src/domain/units.ts';

test('seed catalogue is provenance-rich and explicitly versioned', () => {
  assert.ok(SEED_CATALOGUE.length >= 8);

  for (const record of SEED_CATALOGUE) {
    assert.ok(record.recordVersion, `${record.id} has a record version`);
    assert.ok(record.provenance && record.provenance.length > 0, `${record.id} cites a source`);
    assert.ok(record.licensing, `${record.id} records licensing metadata`);
    assert.ok(
      record.provenance?.every((source) => source.sourceId && source.sourceTitle),
      `${record.id} provenance entries identify their source`
    );
    assert.ok(record.mass.unit.length > 0, `${record.id} mass has a unit`);
    assert.ok(record.mass.value > 0, `${record.id} mass is positive`);

    Object.entries(record.engineeringProperties).forEach(([key, value]) => {
      if (isQuantity(value)) {
        assert.ok(value.unit.trim().length > 0, `${record.id}.${key} has an explicit unit`);
      }
    });

    Object.entries(record.dimensions ?? {}).forEach(([key, value]) => {
      if (value) {
        assert.ok(value.unit.trim().length > 0, `${record.id}.${key} has an explicit unit`);
      }
    });
  }
});

test('seed catalogue covers every component category', () => {
  const categories = new Set(SEED_CATALOGUE.map((record) => record.category));
  assert.deepEqual(
    [...categories].sort(),
    [
      'avionics',
      'control-surfaces',
      'engines',
      'fuel-systems',
      'fuselage',
      'landing-gear',
      'propellers',
      'wings'
    ]
  );
});

test('catalogue records never claim verified status for illustrative data', () => {
  for (const record of SEED_CATALOGUE) {
    assert.notEqual(record.verificationStatus, 'verified', `${record.id} is not labelled verified`);
    const statuses = (record.provenance ?? []).map((source) => source.verificationStatus);
    assert.ok(
      !statuses.includes('verified'),
      `${record.id} has no provenance entry claiming verification`
    );
  }
});

test('catalogue search is paginated and bounded', () => {
  const firstPage = searchCatalogue(SEED_CATALOGUE);
  assert.equal(firstPage.page, 1);
  assert.equal(firstPage.pageSize, DEFAULT_CATALOGUE_PAGE_SIZE);
  assert.ok(firstPage.items.length <= DEFAULT_CATALOGUE_PAGE_SIZE);
  assert.equal(firstPage.total, SEED_CATALOGUE.length);

  const requestedOversize = searchCatalogue(SEED_CATALOGUE, { pageSize: 500 });
  assert.equal(requestedOversize.pageSize, MAX_CATALOGUE_PAGE_SIZE);

  const requestedZero = searchCatalogue(SEED_CATALOGUE, { pageSize: 0, page: 0 });
  assert.equal(requestedZero.pageSize, 1);
  assert.equal(requestedZero.page, 1);
});

test('catalogue search returns one page at a time with stable membership', () => {
  const pageSize = 3;
  const seen: string[] = [];
  let page = 1;
  let more = true;

  while (more) {
    const result = searchCatalogue(SEED_CATALOGUE, { page, pageSize });
    seen.push(...result.items.map((record) => record.id));
    more = result.hasMore;
    page += 1;
  }

  assert.equal(seen.length, SEED_CATALOGUE.length);
  assert.equal(new Set(seen).size, SEED_CATALOGUE.length);
});

test('catalogue filters by text, category, and provenance', () => {
  const byText = searchCatalogue(SEED_CATALOGUE, { text: 'turbofan' });
  assert.equal(byText.total, 1);
  assert.equal(byText.items[0].id, 'engine-turbofan-tf50');

  const byCategory = searchCatalogue(SEED_CATALOGUE, { category: 'wings' });
  assert.ok(byCategory.total >= 2);
  assert.ok(byCategory.items.every((record) => record.category === 'wings'));

  const byProvenance = searchCatalogue(SEED_CATALOGUE, { verification: 'estimated' });
  assert.equal(byProvenance.total, SEED_CATALOGUE.length);
  assert.ok(byProvenance.items.every((record) => record.verificationStatus === 'estimated'));

  const noVerified = searchCatalogue(SEED_CATALOGUE, { verification: 'verified' });
  assert.equal(noVerified.total, 0);

  const noMatch = searchCatalogue(SEED_CATALOGUE, { text: 'no-such-part' });
  assert.equal(noMatch.total, 0);
  assert.equal(noMatch.page, 1);
  assert.equal(noMatch.hasMore, false);
});

test('search text matches maker, model, description, and tags', () => {
  const byModel = searchCatalogue(SEED_CATALOGUE, { text: 'EDU-ENG-02' });
  assert.equal(byModel.items[0]?.id, 'engine-turboprop-tp12');

  const byTag = searchCatalogue(SEED_CATALOGUE, { text: 'empennage' });
  assert.equal(byTag.items[0]?.id, 'control-surface-tail');

  const byMaker = searchCatalogue(SEED_CATALOGUE, { text: 'illustrative dataset' });
  assert.equal(byMaker.total, SEED_CATALOGUE.length);
});
