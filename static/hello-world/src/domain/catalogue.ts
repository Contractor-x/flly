import type {
  CatalogueRecord,
  ComponentCategory,
  VerificationStatus
} from '../types/aerospace.ts';

export const DEFAULT_CATALOGUE_PAGE_SIZE = 20;
export const MAX_CATALOGUE_PAGE_SIZE = 50;

export interface CatalogueQuery {
  text?: string;
  category?: ComponentCategory | 'all';
  verification?: VerificationStatus | 'all';
  page?: number;
  pageSize?: number;
}

export interface CataloguePage {
  items: CatalogueRecord[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/**
 * Bounded catalogue search. The catalogue is never returned in full by the UI;
 * callers ask for one page at a time.
 */
export function searchCatalogue(
  records: readonly CatalogueRecord[],
  query: CatalogueQuery = {}
): CataloguePage {
  const text = (query.text ?? '').trim().toLowerCase();
  const category = query.category ?? 'all';
  const verification = query.verification ?? 'all';
  const page = Math.max(1, Math.floor(query.page ?? 1));
  const pageSize = Math.min(
    MAX_CATALOGUE_PAGE_SIZE,
    Math.max(1, Math.floor(query.pageSize ?? DEFAULT_CATALOGUE_PAGE_SIZE))
  );

  const matches = records.filter((record) => {
    if (category !== 'all' && record.category !== category) {
      return false;
    }

    if (verification !== 'all' && record.verificationStatus !== verification) {
      return false;
    }

    if (text.length === 0) {
      return true;
    }

    const haystack = [
      record.name,
      record.manufacturer,
      record.model,
      record.description,
      ...(record.tags ?? [])
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(text);
  });

  const start = (page - 1) * pageSize;

  return {
    items: matches.slice(start, start + pageSize),
    total: matches.length,
    page,
    pageSize,
    hasMore: start + pageSize < matches.length
  };
}
