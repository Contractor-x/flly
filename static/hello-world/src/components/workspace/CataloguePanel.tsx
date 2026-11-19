import { useDeferredValue, useMemo, useState } from 'react';
import type { CatalogueRecord, ComponentCategory, VerificationStatus } from '../../types/aerospace';
import { COMPONENT_CATEGORIES } from '../../types/aerospace';
import { AIRCRAFT_REGISTRY } from '../../data/aircraftRegistry.ts';
import { searchCatalogue } from '../../domain/catalogue';
import { Badge, VerificationBadge } from '../ui/Badge';
import { Icon } from '../ui/Icon';

interface CataloguePanelProps {
  components: CatalogueRecord[];
  selectedComponentId?: string;
  onSelect: (component: CatalogueRecord) => void;
  onAdd: (component: CatalogueRecord) => void;
}

const PAGE_SIZE = 8;

const verificationOptions: Array<{ value: VerificationStatus | 'all'; label: string }> = [
  { value: 'all', label: 'Any provenance' },
  { value: 'verified', label: 'Verified' },
  { value: 'manufacturer-published', label: 'Manufacturer published' },
  { value: 'secondary-source', label: 'Secondary source' },
  { value: 'estimated', label: 'Estimated' },
  { value: 'experimental', label: 'Experimental' },
  { value: 'unverified', label: 'Unverified' }
];

function formatCategory(category: string): string {
  return category.charAt(0).toUpperCase() + category.slice(1).replace(/-/g, ' ');
}

export function CataloguePanel({
  components,
  selectedComponentId,
  onSelect,
  onAdd
}: CataloguePanelProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ComponentCategory | 'all'>('all');
  const [verification, setVerification] = useState<VerificationStatus | 'all'>('all');
  const [page, setPage] = useState(1);
  const [source, setSource] = useState('');
  const deferredQuery = useDeferredValue(query);

  const result = useMemo(() => {
    const scoped = source
      ? components.filter((component) => component.id.startsWith(`${source}-`))
      : components;
    return searchCatalogue(scoped, {
      text: deferredQuery,
      category,
      verification,
      page,
      pageSize: PAGE_SIZE
    });
  }, [category, components, deferredQuery, page, source, verification]);

  const rangeStart = result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const rangeEnd = Math.min(result.page * result.pageSize, result.total);
  const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize));

  const resetPage = () => setPage(1);

  return (
    <section className="library" aria-labelledby="parts-library-title">
      <div className="library__filters">
        <div className="library__head">
          <h2 className="library__title" id="parts-library-title">
            Parts library
          </h2>
          <span className="library__count">
            {rangeStart}–{rangeEnd} of {result.total}
          </span>
        </div>

        <label className="search">
          <span className="sr-only">Search the parts library</span>
          <Icon name="search" size={15} className="search__icon" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              resetPage();
            }}
            placeholder="Search 1,500+ parts: F-22 wing, Raptor engine, 737 gear…"
          />
        </label>

        <div className="library__filter-row">
          <div className="chips" role="group" aria-label="Filter parts by category">
            <button
              type="button"
              className="chip"
              aria-pressed={category === 'all'}
              onClick={() => {
                setCategory('all');
                resetPage();
              }}
            >
              All parts
            </button>
            {COMPONENT_CATEGORIES.map((item) => (
              <button
                key={item}
                type="button"
                className="chip"
                aria-pressed={category === item}
                onClick={() => {
                  setCategory(item);
                  resetPage();
                }}
              >
                {formatCategory(item)}
              </button>
            ))}
          </div>

          <label className="filter-select" title="Show parts from one real aircraft">
        <span className="sr-only">Filter parts by source aircraft</span>
        <select
          value={source}
          onChange={(event) => {
            setSource(event.target.value);
            resetPage();
          }}
        >
          <option value="">All {AIRCRAFT_REGISTRY.length} aircraft</option>
          {AIRCRAFT_REGISTRY.map((aircraft) => (
            <option key={aircraft.id} value={aircraft.id}>
              {aircraft.short}
            </option>
          ))}
        </select>
      </label>

      <label className="filter-select">
            <span className="sr-only">Filter parts by provenance</span>
            <select
              value={verification}
              onChange={(event) => {
                setVerification(event.target.value as VerificationStatus | 'all');
                resetPage();
              }}
            >
              {verificationOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="library__list">
        {result.items.map((component) => (
          <div
            className="part"
            key={component.id}
            data-selected={selectedComponentId === component.id}
          >
            <button
              type="button"
              className="part__open"
              onClick={() => onSelect(component)}
              aria-label={`Inspect ${component.name}`}
            >
              <p className="part__name">{component.name}</p>
              <span className="part__meta">
                <span>{formatCategory(component.category)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {component.mass.value.toLocaleString()} {component.mass.unit}
                </span>
                <span aria-hidden="true">·</span>
                <span>rev {component.recordVersion}</span>
                <VerificationBadge status={component.verificationStatus} />
              </span>
              {component.description ? (
                <span className="part__desc">{component.description}</span>
              ) : null}
            </button>
            <button
              type="button"
              className="part__add"
              onClick={() => onAdd(component)}
              aria-label={`Add ${component.name} to the aircraft`}
              title="Add to aircraft"
            >
              <Icon name="plus" size={15} />
            </button>
          </div>
        ))}

        {result.total === 0 ? (
          <div className="part__empty">
            No parts match. Try an aircraft name (F-22, Kfir, 737), a maker, or another section.
          </div>
        ) : null}
      </div>

      <nav className="pager" aria-label="Catalogue pages">
        <button
          type="button"
          className="pager__button"
          onClick={() => setPage((current) => Math.max(1, current - 1))}
          disabled={result.page <= 1}
          aria-label="Previous catalogue page"
        >
          <Icon name="chevron-left" size={14} />
        </button>
        <span className="pager__status">
          Page {result.page} of {lastPage}
        </span>
        <button
          type="button"
          className="pager__button"
          onClick={() => setPage((current) => Math.min(lastPage, current + 1))}
          disabled={!result.hasMore}
          aria-label="Next catalogue page"
        >
          <Icon name="chevron-right" size={14} />
        </button>
      </nav>

      <Badge tone="quiet" title="Public reference figures for real aircraft. Derived geometry and masses are estimates, not manufacturer data.">
        Public reference data · derived estimates
      </Badge>
    </section>
  );
}
