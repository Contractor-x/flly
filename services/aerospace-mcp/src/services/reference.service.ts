import type { ReferenceRecord } from '../domain/types.js';
import type { KnowledgeRepository } from '../repositories/knowledge.repository.js';
import { ServiceError } from './errors.js';

export class ReferenceService {
  readonly #repository: KnowledgeRepository;

  constructor(repository: KnowledgeRepository) {
    this.#repository = repository;
  }

  get(referenceId: string): ReferenceRecord {
    const record = this.#repository.getReference(referenceId);
    if (!record) {
      throw new ServiceError(
        'NOT_FOUND',
        `No technical reference matches id "${referenceId}".`,
        { referenceId }
      );
    }
    return record;
  }

  list(): readonly ReferenceRecord[] {
    return this.#repository.listReferences();
  }
}
