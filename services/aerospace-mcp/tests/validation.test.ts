import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FIXTURES } from '../src/data/fixtures/index.js';
import type { ComponentRecord } from '../src/domain/types.js';
import { validateComponentRecord } from '../src/validation/validate-component.js';

function baseComponent(): ComponentRecord {
  return structuredClone(FIXTURES.components[0] as ComponentRecord);
}

function statusOf(
  result: ReturnType<typeof validateComponentRecord>,
  id: 'schema' | 'units' | 'domains' | 'provenance' | 'verification'
): string | undefined {
  return result.checks.find((check) => check.id === id)?.status;
}

describe('component validation', () => {
  it('accepts every stored fixture component', () => {
    for (const component of FIXTURES.components) {
      const result = validateComponentRecord(component);
      assert.equal(
        result.valid,
        true,
        `${component.id} should validate: ${JSON.stringify(result.issues)}`
      );
      assert.ok(result.checks.every((check) => check.status === 'pass'));
    }
  });

  it('rejects an unknown unit and fails the unit check', () => {
    const component = baseComponent();
    component.mass = { value: 350, unit: 'stone' };
    const result = validateComponentRecord(component);

    assert.equal(result.valid, false);
    assert.equal(statusOf(result, 'units'), 'fail');
    assert.ok(result.issues.some((issue) => issue.code === 'UNIT_INVALID'));
  });

  it('rejects a dimension mismatch on a specification', () => {
    const component = baseComponent();
    component.specifications[0] = {
      key: 'aspectRatio',
      label: 'Aspect ratio',
      kind: 'ratio',
      value: 7.2,
      unit: 'kg'
    };
    const result = validateComponentRecord(component);

    assert.equal(result.valid, false);
    assert.ok(
      result.issues.some(
        (issue) => issue.code === 'UNIT_INVALID' && issue.path === 'specifications.aspectRatio'
      )
    );
  });

  it('rejects a negative mass', () => {
    const component = baseComponent();
    component.mass = { value: -10, unit: 'kg' };
    const result = validateComponentRecord(component);

    assert.equal(result.valid, false);
    assert.ok(result.issues.some((issue) => issue.code === 'DOMAIN_MASS'));
  });

  it('rejects an out-of-domain lift coefficient', () => {
    const component = baseComponent();
    const coefficient = component.specifications.find(
      (entry) => entry.key === 'maxLiftCoefficient'
    );
    assert.ok(coefficient);
    if (coefficient) {
      coefficient.value = 34;
    }
    const result = validateComponentRecord(component);

    assert.equal(result.valid, false);
    assert.ok(result.issues.some((issue) => issue.code === 'DOMAIN_COEFFICIENT'));
  });

  it('rejects a verification claim stronger than its provenance', () => {
    const component = baseComponent();
    component.verificationStatus = 'manufacturer-published';
    const result = validateComponentRecord(component);

    assert.equal(result.valid, false);
    assert.equal(statusOf(result, 'verification'), 'fail');
    assert.ok(
      result.issues.some((issue) => issue.code === 'VERIFICATION_MISMATCH')
    );
  });

  it('requires a URL and organisation for a verified status', () => {
    const component = baseComponent();
    component.verificationStatus = 'independently-verified';
    component.provenance = [
      {
        sourceId: 'anonymous',
        sourceTitle: 'Anonymous note',
        verificationStatus: 'independently-verified',
        confidence: 'low'
      }
    ];
    const result = validateComponentRecord(component);

    assert.equal(result.valid, false);
    assert.ok(
      result.issues.some(
        (issue) => issue.code === 'PROVENANCE_VERIFICATION_UNSUPPORTED'
      )
    );
  });

  it('warns when machine extraction is presented as verification', () => {
    const component = baseComponent();
    component.provenance = [
      {
        sourceId: 'parsed-pdf',
        sourceTitle: 'Parsed table',
        organization: 'Example organisation',
        url: 'https://example.com/table',
        extractionMethod: 'machine-extracted',
        verificationStatus: 'independently-verified',
        confidence: 'low'
      }
    ];
    component.verificationStatus = 'independently-verified';
    const result = validateComponentRecord(component);

    assert.equal(result.valid, true);
    assert.ok(
      result.issues.some(
        (issue) => issue.code === 'MACHINE_EXTRACTION_NOT_VERIFICATION'
      )
    );
  });

  it('reports schema errors without leaking a stack trace', () => {
    const result = validateComponentRecord({ id: 'broken' });

    assert.equal(result.valid, false);
    assert.equal(result.schemaValid, false);
    assert.equal(statusOf(result, 'schema'), 'fail');
    assert.ok(result.issues.length > 0);
    assert.ok(result.issues.every((issue) => issue.code === 'SCHEMA_INVALID'));
  });

  it('always returns the evidence disclaimer', () => {
    const result = validateComponentRecord(baseComponent());
    assert.match(result.disclaimer, /does not establish that a design is airworthy/);
  });
});
