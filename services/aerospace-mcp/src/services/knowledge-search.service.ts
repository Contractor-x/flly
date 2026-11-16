import type {
  AnyRecord,
  KnowledgeRecordSummary,
  RecordType,
  SearchHit,
  SearchResult,
  Topic,
  VerificationStatus,
  ConfidenceLevel
} from '../domain/types.js';
import { KNOWLEDGE_SCHEMA_VERSION } from '../domain/types.js';
import { provenanceSources, strongestVerification } from '../domain/provenance.js';
import type { KnowledgeRepository } from '../repositories/knowledge.repository.js';
import { ServiceError } from './errors.js';

/**
 * Deterministic full-text search over the fixture catalogue.
 *
 * Start with exact identifiers and normalised terms, as the Phase 07
 * specification requires. No vector index is introduced without measured need.
 */

export interface KnowledgeSearchInput {
  query: string;
  topic?: Topic;
  category?: RecordType;
  sourceType?: 'fixture' | 'reference';
  limit?: number;
}

interface IndexedRecord {
  summary: KnowledgeRecordSummary;
  normalizedId: string;
  normalizedTitle: string;
  normalizedText: string;
  tags: string[];
}

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'of',
  'and',
  'or',
  'for',
  'to',
  'in',
  'with',
  'on',
  'by',
  'is',
  'are',
  'what',
  'how',
  'does',
  'do'
]);

export function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(' ')
    .filter((term) => term.length >= 2 && !STOP_WORDS.has(term));
}

function clampLimit(limit: number | undefined): number {
  if (limit === undefined) {
    return 5;
  }
  return Math.min(25, Math.max(1, Math.trunc(limit)));
}

function recordTopic(record: AnyRecord): Topic {
  switch (record.recordType) {
    case 'equation':
      return record.topic;
    case 'engine':
      return 'propulsion';
    case 'aircraft':
      return 'flight-mechanics';
    case 'reference':
      return record.tags.includes('atmosphere') ? 'atmosphere' : 'aerodynamics';
    case 'component':
      switch (record.category) {
        case 'wings':
          return 'aerodynamics';
        case 'engines':
        case 'propellers':
          return 'propulsion';
        case 'fuselage':
        case 'landing-gear':
        case 'structures':
          return 'structures';
        case 'control-surfaces':
        case 'empennage':
          return 'flight-mechanics';
        case 'electrical':
        case 'thermal':
        case 'ice-protection':
        case 'cabin-systems':
        case 'avionics':
        case 'fuel-systems':
          return 'systems';
        default:
          return 'systems';
      }
  }
}

function recordSearchText(record: AnyRecord): string {
  switch (record.recordType) {
    case 'aircraft':
      return [
        record.title,
        record.summary,
        record.manufacturer,
        record.model,
        record.status,
        ...record.specifications.map((entry) => `${entry.label} ${entry.key}`),
        ...record.tags
      ].join(' ');
    case 'component':
      return [
        record.title,
        record.summary,
        record.manufacturer,
        record.model,
        record.category,
        ...record.specifications.map((entry) => `${entry.label} ${entry.key}`),
        ...record.interfaces.map((entry) => `${entry.label} ${entry.kind}`),
        ...record.tags
      ].join(' ');
    case 'engine':
      return [
        record.title,
        record.summary,
        record.manufacturer,
        record.model,
        record.engineType,
        ...record.specifications.map((entry) => `${entry.label} ${entry.key}`),
        ...record.tags
      ].join(' ');
    case 'equation':
      return [
        record.title,
        record.summary,
        record.equation,
        record.discipline,
        ...record.variables.map((entry) => `${entry.symbol} ${entry.name}`),
        ...record.assumptions,
        ...record.tags
      ].join(' ');
    case 'reference':
      return [
        record.title,
        record.summary,
        record.organization,
        record.licence ?? '',
        ...record.tags
      ].join(' ');
  }
}

function toSummary(record: AnyRecord): KnowledgeRecordSummary {
  return {
    recordId: record.id,
    title: record.title,
    summary:
      record.summary.length > 320
        ? `${record.summary.slice(0, 317)}...`
        : record.summary,
    recordType: record.recordType,
    topic: recordTopic(record),
    verificationStatus: strongestVerification([
      record.verificationStatus,
      ...record.provenance.map((entry) => entry.verificationStatus)
    ]),
    confidence: strongestConfidence(record.provenance),
    sources: provenanceSources(record.provenance),
    tags: [...record.tags]
  };
}

export class KnowledgeSearchService {
  readonly #repository: KnowledgeRepository;
  #index: IndexedRecord[] | undefined;

  constructor(repository: KnowledgeRepository) {
    this.#repository = repository;
  }

  #records(): AnyRecord[] {
    return [
      ...this.#repository.listAircraft(),
      ...this.#repository.listComponents(),
      ...this.#repository.listEngines(),
      ...this.#repository.listEquations(),
      ...this.#repository.listReferences()
    ];
  }

  #buildIndex(): IndexedRecord[] {
    if (this.#index) {
      return this.#index;
    }
    this.#index = this.#records().map((record) => {
      const summary = toSummary(record);
      return {
        summary,
        normalizedId: normalizeText(record.id),
        normalizedTitle: normalizeText(record.title),
        normalizedText: normalizeText(recordSearchText(record)),
        tags: record.tags.map(normalizeText)
      };
    });
    return this.#index;
  }

  search(input: KnowledgeSearchInput): SearchResult {
    const query = input.query.trim();
    if (query.length < 2 || query.length > 160) {
      throw new ServiceError(
        'INVALID_INPUT',
        'Query must be between 2 and 160 characters.'
      );
    }

    const limit = clampLimit(input.limit);
    const terms = tokenize(query);
    if (terms.length === 0) {
      throw new ServiceError(
        'INVALID_INPUT',
        'Query must contain at least one searchable term.'
      );
    }

    const normalizedQuery = normalizeText(query);
    const indexed = this.#buildIndex();

    const filtered = indexed.filter((entry) => {
      const summary = entry.summary;
      if (input.topic && summary.topic !== input.topic) {
        return false;
      }
      if (input.category && summary.recordType !== input.category) {
        return false;
      }
      if (input.sourceType === 'reference' && summary.recordType !== 'reference') {
        return false;
      }
      if (input.sourceType === 'fixture' && summary.recordType === 'reference') {
        return false;
      }
      return true;
    });

    const scored: SearchHit[] = [];
    for (const entry of filtered) {
      let score = 0;
      const matchedTerms: string[] = [];

      if (entry.normalizedId === normalizedQuery) {
        score += 120;
      } else if (entry.normalizedId.includes(normalizedQuery)) {
        score += 55;
      } else if (terms.every((term) => entry.normalizedId.includes(term))) {
        score += 38;
      }

      if (entry.normalizedTitle === normalizedQuery) {
        score += 90;
      } else if (entry.normalizedTitle.includes(normalizedQuery)) {
        score += 45;
      }

      if (entry.normalizedText.includes(normalizedQuery)) {
        score += 16;
      }

      for (const term of terms) {
        let termScore = 0;
        if (entry.normalizedTitle.includes(term)) {
          termScore += 14;
        }
        if (entry.tags.some((tag) => tag.includes(term))) {
          termScore += 10;
        }
        if (entry.normalizedText.includes(term)) {
          termScore += 3;
        }
        if (termScore > 0) {
          matchedTerms.push(term);
          score += termScore;
        }
      }

      if (score > 0) {
        scored.push({
          ...entry.summary,
          score,
          matchedTerms: [...new Set(matchedTerms)].sort()
        });
      }
    }

    scored.sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }
      return left.recordId.localeCompare(right.recordId);
    });

    return {
      schemaVersion: KNOWLEDGE_SCHEMA_VERSION,
      query,
      ...(input.topic ? { topic: input.topic } : {}),
      ...(input.category ? { category: input.category } : {}),
      count: Math.min(scored.length, limit),
      totalMatches: scored.length,
      limit,
      results: scored.slice(0, limit)
    };
  }

  invalidate(): void {
    this.#index = undefined;
  }
}

export function verificationSummary(
  status: VerificationStatus
): string {
  switch (status) {
    case 'manufacturer-published':
      return 'Published by the manufacturer. Still not an airworthiness determination.';
    case 'independently-verified':
      return 'Checked by an independent party. The MCP service does not re-certify it.';
    case 'secondary-source':
      return 'Taken from a secondary or educational reference.';
    case 'estimated':
      return 'An FLLY estimate, not manufacturer data.';
    case 'experimental':
      return 'Experimental data. Applicability is limited to the recorded test.';
    case 'unverified':
      return 'No verification is claimed.';
  }
}


function strongestConfidence(
  provenance: Array<{ confidence: ConfidenceLevel }>
): ConfidenceLevel {
  if (provenance.some((entry) => entry.confidence === 'high')) {
    return 'high';
  }
  if (provenance.some((entry) => entry.confidence === 'medium')) {
    return 'medium';
  }
  return 'low';
}
