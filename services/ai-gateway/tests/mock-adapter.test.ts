import assert from 'node:assert/strict';
import test from 'node:test';
import { MockDecisionModel } from '../src/adapters/mock.adapter.js';
import type { DecisionRequest } from '../src/domain/decision-model.js';

const REQUEST: DecisionRequest = {
  state: 'FLLY evidence pack\n<evidence id="diag-1">Wing loading is high.</evidence>',
  questions: {
    driver_0: {
      type: 'choice',
      instructions: 'Which concept drives the finding?',
      criteria: { concept_a: 'First', concept_b: 'Second' }
    },
    consistency_0: {
      type: 'noul',
      instructions: 'Is the finding consistent?'
    },
    path_0: {
      type: 'score',
      instructions: 'How strong is this path?',
      criteria: ['low', 'medium', 'high']
    }
  }
};

test('the mock adapter is deterministic', async () => {
  const mock = new MockDecisionModel();
  const first = await mock.evaluate(REQUEST);
  const second = await mock.evaluate(REQUEST);

  assert.deepEqual(first, second);
  assert.equal(first.model, 'mock-jev-1');
  assert.equal(mock.info.live, false);
  assert.equal(mock.info.provider, 'mock');
  assert.match(mock.info.detail, /Not a trained model/);
});

test('the mock adapter answers every question with the right answer type', async () => {
  const mock = new MockDecisionModel();
  const response = await mock.evaluate(REQUEST);

  const driver = response.answers.driver_0;
  assert.equal(driver?.type, 'choice');
  if (driver?.type === 'choice') {
    assert.equal(['concept_a', 'concept_b'].includes(driver.choice), true);
    assert.equal(driver.confidence >= 0 && driver.confidence <= 1, true);
  }

  const consistency = response.answers.consistency_0;
  assert.equal(consistency?.type, 'noul');
  if (consistency?.type === 'noul') {
    assert.equal(consistency.noul >= 0 && consistency.noul <= 1, true);
  }

  const path = response.answers.path_0;
  assert.equal(path?.type, 'score');
  if (path?.type === 'score') {
    assert.equal(path.score >= 0 && path.score <= 2, true);
    assert.equal(path.legend['0'], 'low');
  }
});

test('different states produce different mock answers', async () => {
  const mock = new MockDecisionModel();
  const first = await mock.evaluate(REQUEST);
  const second = await mock.evaluate({ ...REQUEST, state: `${REQUEST.state} extra` });

  assert.notDeepEqual(first.answers, second.answers);
});
