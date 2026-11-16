import type { AircraftRecord } from '../domain/types.js';
import type { KnowledgeRepository } from '../repositories/knowledge.repository.js';
import { normalizeText } from './knowledge-search.service.js';
import { ServiceError } from './errors.js';

export interface AircraftLookupInput {
  aircraftId?: string;
  manufacturer?: string;
  model?: string;
  limit?: number;
}

export interface AircraftLookupResult {
  query: AircraftLookupInput;
  matches: AircraftRecord[];
  totalMatches: number;
  bounded: boolean;
}

export class AircraftService {
  readonly #repository: KnowledgeRepository;

  constructor(repository: KnowledgeRepository) {
    this.#repository = repository;
  }

  lookup(input: AircraftLookupInput): AircraftLookupResult {
    if (!input.aircraftId && !input.manufacturer && !input.model) {
      throw new ServiceError(
        'INVALID_INPUT',
        'Provide an aircraftId, manufacturer, or model.'
      );
    }

    const limit = Math.min(10, Math.max(1, Math.trunc(input.limit ?? 5)));

    if (input.aircraftId) {
      const record = this.#repository.getAircraft(input.aircraftId);
      if (!record) {
        throw new ServiceError(
          'NOT_FOUND',
          `No aircraft record matches id "${input.aircraftId}".`,
          { aircraftId: input.aircraftId }
        );
      }
      return {
        query: input,
        matches: [record],
        totalMatches: 1,
        bounded: false
      };
    }

    const manufacturer = input.manufacturer ? normalizeText(input.manufacturer) : undefined;
    const model = input.model ? normalizeText(input.model) : undefined;

    const matches = this.#repository
      .listAircraft()
      .filter((record) => {
        const recordManufacturer = normalizeText(record.manufacturer);
        const recordModel = normalizeText(record.model);
        if (manufacturer && !recordManufacturer.includes(manufacturer)) {
          return false;
        }
        if (model && !recordModel.includes(model)) {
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
