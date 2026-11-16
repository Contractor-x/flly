import type { EquationRecord, Topic } from '../domain/types.js';
import type { KnowledgeRepository } from '../repositories/knowledge.repository.js';
import { normalizeText } from './knowledge-search.service.js';
import { ServiceError } from './errors.js';

export interface EquationSearchInput {
  query?: string;
  discipline?: string;
  topic?: Topic;
  limit?: number;
}

export class EquationService {
  readonly #repository: KnowledgeRepository;

  constructor(repository: KnowledgeRepository) {
    this.#repository = repository;
  }

  get(equationId: string): EquationRecord {
    const record = this.#repository.getEquation(equationId);
    if (!record) {
      throw new ServiceError(
        'NOT_FOUND',
        `No engineering equation matches id "${equationId}".`,
        { equationId }
      );
    }
    return record;
  }

  search(input: EquationSearchInput): EquationRecord[] {
    const limit = Math.min(25, Math.max(1, Math.trunc(input.limit ?? 10)));
    const query = input.query ? normalizeText(input.query) : undefined;
    const discipline = input.discipline
      ? normalizeText(input.discipline)
      : undefined;

    if (!query && !discipline && !input.topic) {
      return [...this.#repository.listEquations()]
        .sort((left, right) => left.id.localeCompare(right.id))
        .slice(0, limit);
    }

    const terms = query ? query.split(' ').filter(Boolean) : [];

    return this.#repository
      .listEquations()
      .filter((record) => {
        if (input.topic && record.topic !== input.topic) {
          return false;
        }
        if (discipline && !normalizeText(record.discipline).includes(discipline)) {
          return false;
        }
        if (terms.length > 0) {
          const text = normalizeText(
            [
              record.title,
              record.summary,
              record.equation,
              record.discipline,
              ...record.variables.map((entry) => `${entry.symbol} ${entry.name}`),
              ...record.tags
            ].join(' ')
          );
          return terms.every((term) => text.includes(term));
        }
        return true;
      })
      .sort((left, right) => {
        const leftTitle = normalizeText(left.title);
        const rightTitle = normalizeText(right.title);
        const leftExact = query && leftTitle === query ? 0 : 1;
        const rightExact = query && rightTitle === query ? 0 : 1;
        if (leftExact !== rightExact) {
          return leftExact - rightExact;
        }
        return left.id.localeCompare(right.id);
      })
      .slice(0, limit);
  }

  listDisciplines(): string[] {
    return [...new Set(this.#repository.listEquations().map((record) => record.discipline))]
      .sort((left, right) => left.localeCompare(right));
  }
}
