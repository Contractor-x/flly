import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServices } from '../src/services/index.js';
import { ServiceError } from '../src/services/errors.js';

const services = createServices();

describe('knowledge search', () => {
  it('ranks an exact record id first', () => {
    const result = services.search.search({ query: 'wing-naca-0012' });
    assert.ok(result.results.length > 0);
    assert.equal(result.results[0]?.recordId, 'wing-naca-0012');
  });

  it('finds propulsion records by term', () => {
    const result = services.search.search({ query: 'turbofan', limit: 10 });
    const ids = result.results.map((hit) => hit.recordId);
    assert.ok(ids.includes('tf50-turbofan'));
    assert.ok(ids.includes('engine-turbofan-tf50'));
  });

  it('filters by topic and record type', () => {
    const equations = services.search.search({
      query: 'lift',
      category: 'equation',
      limit: 10
    });
    assert.ok(equations.results.length > 0);
    assert.ok(equations.results.every((hit) => hit.recordType === 'equation'));

    const propulsion = services.search.search({
      query: 'engine',
      topic: 'propulsion',
      limit: 10
    });
    assert.ok(propulsion.results.length > 0);
    assert.ok(propulsion.results.every((hit) => hit.topic === 'propulsion'));
  });

  it('can restrict results to external reference metadata', () => {
    const result = services.search.search({
      query: 'atmosphere',
      sourceType: 'reference',
      limit: 10
    });
    assert.ok(result.results.length > 0);
    assert.ok(result.results.every((hit) => hit.recordType === 'reference'));
  });

  it('normalises accents and punctuation', () => {
    const result = services.search.search({ query: '  NACA-0012  ' });
    assert.equal(result.results[0]?.recordId, 'wing-naca-0012');
  });

  it('bounds result count and reports totals', () => {
    const result = services.search.search({ query: 'aerodynamics', limit: 3 });
    assert.ok(result.results.length <= 3);
    assert.equal(result.limit, 3);
    assert.ok(result.totalMatches >= result.results.length);
    assert.equal(result.count, result.results.length);
  });

  it('clamps limits into the documented range', () => {
    const result = services.search.search({ query: 'wing', limit: 500 });
    assert.equal(result.limit, 25);
    assert.ok(result.results.length <= 25);
  });

  it('rejects queries that are too short', () => {
    assert.throws(
      () => services.search.search({ query: 'a' }),
      (error: unknown) =>
        error instanceof ServiceError && error.code === 'INVALID_INPUT'
    );
  });

  it('rejects queries made only of stop words', () => {
    assert.throws(
      () => services.search.search({ query: 'the and of' }),
      (error: unknown) =>
        error instanceof ServiceError && error.code === 'INVALID_INPUT'
    );
  });
});

describe('entity services', () => {
  it('looks up an aircraft by stable id', () => {
    const result = services.aircraft.lookup({ aircraftId: 'flly-alpha-1' });
    assert.equal(result.totalMatches, 1);
    assert.equal(result.matches[0]?.fictional, true);
  });

  it('returns a controlled error for a missing aircraft', () => {
    assert.throws(
      () => services.aircraft.lookup({ aircraftId: 'no-such-aircraft' }),
      (error: unknown) =>
        error instanceof ServiceError && error.code === 'NOT_FOUND'
    );
  });

  it('groups engines by manufacturer without inventing data', () => {
    const result = services.engines.lookup({ manufacturer: 'Illustrative dataset' });
    assert.equal(result.totalMatches, 11);
    assert.ok(result.matches.every((engine) => engine.verificationStatus === 'estimated'));
  });

  it('compares components in canonical units and reports gaps', () => {
    const comparison = services.components.compare([
      'wing-naca-0012',
      'fuselage-standard-tub'
    ]);
    assert.equal(comparison.componentCount, 2);
    const mass = comparison.metrics.find((row) => row.key === 'mass');
    assert.ok(mass);
    assert.equal(mass?.unit, 'kg');
    assert.equal(mass?.values.length, 2);
    assert.ok(comparison.missing.length > 0);
    assert.ok(
      comparison.notes.some((note) => note.includes('never assumed to be zero'))
    );
  });

  it('rejects comparisons with fewer than two distinct components', () => {
    assert.throws(
      () => services.components.compare(['wing-naca-0012', 'wing-naca-0012']),
      (error: unknown) =>
        error instanceof ServiceError && error.code === 'INVALID_INPUT'
    );
  });

  it('searches equations by discipline', () => {
    const equations = services.equations.search({ discipline: 'Aerodynamics' });
    assert.ok(equations.length > 0);
    assert.ok(
      equations.every((record) => record.discipline.toLowerCase() === 'aerodynamics')
    );
  });

  it('lists references without document bodies', () => {
    const references = services.references.list();
    assert.ok(references.length >= 5);
    assert.ok(references.every((record) => record.permittedUse.length > 0));
  });
});
