import type { EngineRecord } from '../domain/types.js';
import type { KnowledgeRepository } from '../repositories/knowledge.repository.js';
import { normalizeText } from './knowledge-search.service.js';
import { ServiceError } from './errors.js';

export interface EngineLookupInput {
  engineId?: string;
  manufacturer?: string;
  model?: string;
  limit?: number;
}

export class EngineService {
  readonly #repository: KnowledgeRepository;

  constructor(repository: KnowledgeRepository) {
    this.#repository = repository;
  }

  get(engineId: string): EngineRecord {
    const record = this.#repository.getEngine(engineId);
    if (!record) {
      throw new ServiceError(
        'NOT_FOUND',
        `No engine record matches id "${engineId}".`,
        { engineId }
      );
    }
    return record;
  }

  lookup(input: EngineLookupInput): {
    query: EngineLookupInput;
    matches: EngineRecord[];
    totalMatches: number;
    bounded: boolean;
  } {
    if (!input.engineId && !input.manufacturer && !input.model) {
      throw new ServiceError(
        'INVALID_INPUT',
        'Provide an engineId, manufacturer, or model.'
      );
    }

    const limit = Math.min(10, Math.max(1, Math.trunc(input.limit ?? 5)));

    if (input.engineId) {
      return {
        query: input,
        matches: [this.get(input.engineId)],
        totalMatches: 1,
        bounded: false
      };
    }

    const manufacturer = input.manufacturer
      ? normalizeText(input.manufacturer)
      : undefined;
    const model = input.model ? normalizeText(input.model) : undefined;

    const matches = this.#repository
      .listEngines()
      .filter((record) => {
        if (manufacturer && !normalizeText(record.manufacturer).includes(manufacturer)) {
          return false;
        }
        if (model && !normalizeText(record.model).includes(model)) {
          return false;
        }
        return true;
      })
      .sort((left, right) => left.id.localeCompare(right.id));

    return {
      query: input,
      matches: matches.slice(0, limit),
      totalMatches: matches.length,
      bounded: matches.length > limit
    };
  }
}
