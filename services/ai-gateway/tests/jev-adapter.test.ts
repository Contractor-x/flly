import assert from 'node:assert/strict';
import test from 'node:test';
import { JevDecisionModel } from '../src/adapters/jev.adapter.js';
import { AiGatewayError } from '../src/domain/errors.js';
import type { DecisionRequest } from '../src/domain/decision-model.js';

const REQUEST: DecisionRequest = {
  state: 'FLLY evidence pack',
  questions: {
    driver_0: {
      type: 'choice',
      instructions: 'Which concept drives the finding?',
      criteria: { concept_a: 'First', concept_b: 'Second' }
    },
    consistency_0: { type: 'noul', instructions: 'Is it consistent?' }
  }
};

interface Captured {
  url: string;
  authorisation: string | null;
}

function fakeFetch(
  captured: Captured[],
  respond: (url: string) => Response
): typeof fetch {
  return async (input, init) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const headers = new Headers(init?.headers);
    captured.push({ url, authorisation: headers.get('authorization') });
    return respond(url);
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

test('the Jev adapter maps typed answers and reports the provider model id', async () => {
  const captured: Captured[] = [];
  const model = new JevDecisionModel({
    apiKey: 'test-key-not-a-real-secret',
    fetch: fakeFetch(captured, () =>
      json({
        model: 'jev-1.14.0',
        answers: {
          driver_0: {
            type: 'choice',
            choice: 'concept_a',
            confidence: 0.82,
            probabilities: { concept_a: 0.82, concept_b: 0.18 }
          },
          consistency_0: { type: 'noul', noul: 0.74 }
        }
      })
    )
  });

  const response = await model.evaluate(REQUEST);

  assert.equal(response.model, 'jev-1.14.0');
  const driver = response.answers.driver_0;
  assert.equal(driver?.type, 'choice');
  if (driver?.type === 'choice') {
    assert.equal(driver.choice, 'concept_a');
    assert.equal(driver.confidence, 0.82);
  }
  const consistency = response.answers.consistency_0;
  assert.equal(consistency?.type, 'noul');

  assert.equal(captured.length, 1);
  assert.match(captured[0]!.url, /\/v1\/systemone$/);
  assert.equal(captured[0]!.authorisation, 'Bearer test-key-not-a-real-secret');
  assert.equal(model.info().live, true);
  assert.equal(model.info().model, 'jev-latest');
});

test('the Jev adapter drops an answer that does not match its question type', async () => {
  const model = new JevDecisionModel({
    apiKey: 'test-key',
    fetch: fakeFetch([], () =>
      json({
        model: 'jev-1.14.0',
        answers: {
          // A noul answer where a choice was requested.
          driver_0: { type: 'noul', noul: 0.5 },
          consistency_0: { type: 'noul', noul: 0.5 }
        }
      })
    )
  });

  const response = await model.evaluate(REQUEST);
  assert.equal(response.answers.driver_0, undefined);
  assert.equal(response.answers.consistency_0?.type, 'noul');
});

test('a 401 becomes a controlled AI_UNAVAILABLE error without the provider body', async () => {
  const model = new JevDecisionModel({
    apiKey: 'test-key',
    maxRetries: 0,
    fetch: fakeFetch([], () =>
      json(
        {
          error: {
            message: 'Invalid API key sk-live-super-secret; check console.typesafe.ai'
          }
        },
        401
      )
    )
  });

  await assert.rejects(
    () => model.evaluate(REQUEST),
    (error: unknown) => {
      assert.equal(error instanceof AiGatewayError, true);
      if (error instanceof AiGatewayError) {
        assert.equal(error.code, 'AI_UNAVAILABLE');
        assert.equal(error.message.includes('sk-live-super-secret'), false);
        assert.match(error.message, /API key/);
      }
      return true;
    }
  );
});

test('a 429 becomes a controlled error rather than an exception with a body', async () => {
  const model = new JevDecisionModel({
    apiKey: 'test-key',
    maxRetries: 0,
    fetch: fakeFetch([], () =>
      json({ error: { message: 'rate limited for account acme' } }, 429)
    )
  });

  await assert.rejects(
    () => model.evaluate(REQUEST),
    (error: unknown) => {
      if (error instanceof AiGatewayError) {
        assert.equal(error.code, 'AI_UNAVAILABLE');
        assert.equal(error.message.includes('acme'), false);
      }
      return true;
    }
  );
});

test('a transport failure becomes a controlled error with no raw detail', async () => {
  const model = new JevDecisionModel({
    apiKey: 'test-key',
    maxRetries: 0,
    fetch: async () => {
      throw new Error('getaddrinfo ENOTFOUND internal.example');
    }
  });

  await assert.rejects(
    () => model.evaluate(REQUEST),
    (error: unknown) => {
      assert.equal(error instanceof AiGatewayError, true);
      if (error instanceof AiGatewayError) {
        assert.equal(error.code, 'AI_UNAVAILABLE');
        assert.equal(error.message.includes('internal.example'), false);
      }
      return true;
    }
  );
});

test('without a key the adapter is unavailable and refuses to call the network', async () => {
  const captured: Captured[] = [];
  const model = new JevDecisionModel({
    apiKey: undefined,
    fetch: fakeFetch(captured, () => json({ model: 'x', answers: {} }))
  });

  assert.equal(model.info().available, false);
  assert.match(model.info().detail, /TYPESAFE_API_KEY is not set/);

  await assert.rejects(
    () => model.evaluate(REQUEST),
    (error: unknown) => {
      assert.equal(error instanceof AiGatewayError, true);
      if (error instanceof AiGatewayError) {
        assert.equal(error.code, 'AI_UNAVAILABLE');
      }
      return true;
    }
  );
  assert.equal(captured.length, 0);
});

test('the adapter never echoes the API key in its readiness detail', () => {
  const model = new JevDecisionModel({ apiKey: 'sk-live-super-secret' });
  assert.equal(JSON.stringify(model.info()).includes('sk-live-super-secret'), false);
});
