import type {
  DecisionAnswer,
  DecisionModel,
  DecisionModelInfo,
  DecisionRequest,
  DecisionResponse
} from '../domain/decision-model.js';

/**
 * Labelled mock decision model.
 *
 * The mock exists so that the whole gateway, the FLLY client, and the UI can be
 * built and tested without an API key. It is deterministic: the same request
 * always produces the same answers, derived from a hash of the question name
 * and the supplied state.
 *
 * It does not understand aerospace engineering. Every response is labelled
 * `provider: "mock"`, and the service attaches a `MOCK_ADAPTER` warning. A
 * mock answer must never be presented as live model output.
 */

const MOCK_MODEL_ID = 'mock-jev-1';

function fnv1a(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function unit(name: string, state: string, salt = ''): number {
  return (fnv1a(`${name}\u0000${salt}\u0000${state}`) % 10_000) / 10_000;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function mockAnswer(
  name: string,
  question: DecisionRequest['questions'][string],
  state: string
): DecisionAnswer {
  switch (question.type) {
    case 'choice': {
      const labels = Object.keys(question.criteria);
      const selected = labels[Math.floor(unit(name, state) * labels.length)] ?? labels[0] ?? '';
      const probabilities: Record<string, number> = {};
      const share = round(0.45 + unit(name, state, 'share') * 0.5);
      const remainder = round((1 - share) / Math.max(1, labels.length - 1));
      for (const label of labels) {
        probabilities[label] = label === selected ? share : remainder;
      }
      return {
        type: 'choice',
        choice: selected,
        confidence: share,
        probabilities
      };
    }
    case 'score': {
      const levels = question.criteria.length;
      const index = Math.min(levels - 1, Math.floor(unit(name, state) * levels));
      const confidence = round(0.45 + unit(name, state, 'confidence') * 0.5);
      const probabilities: Record<string, number> = {};
      for (let level = 0; level < levels; level += 1) {
        probabilities[String(level)] =
          level === index ? confidence : round((1 - confidence) / Math.max(1, levels - 1));
      }
      const legend: Record<string, string> = {};
      question.criteria.forEach((criterion, level) => {
        legend[String(level)] = criterion;
      });
      return {
        type: 'score',
        score: index,
        confidence,
        legend,
        probabilities
      };
    }
    case 'noul':
      return {
        type: 'noul',
        noul: round(0.45 + unit(name, state) * 0.5)
      };
  }
}

export class MockDecisionModel implements DecisionModel<DecisionRequest, DecisionResponse> {
  readonly info: DecisionModelInfo = {
    provider: 'mock',
    model: MOCK_MODEL_ID,
    live: false,
    available: true,
    detail: 'Deterministic labelled mock. Not a trained model and not live provider output.'
  };

  async evaluate(input: DecisionRequest): Promise<DecisionResponse> {
    const answers: Record<string, DecisionAnswer> = {};
    for (const [name, question] of Object.entries(input.questions)) {
      answers[name] = mockAnswer(name, question, input.state);
    }
    return { model: MOCK_MODEL_ID, answers };
  }
}
