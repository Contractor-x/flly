import { useDeferredValue, useMemo, useState } from 'react';
import type { ComponentRecord } from '../../types/aerospace';
import { Badge, VerificationBadge } from '../ui/Badge';
import { Icon } from '../ui/Icon';

interface CataloguePanelProps {
  components: ComponentRecord[];
  selectedComponentId?: string;
  onSelect: (component: ComponentRecord) => void;
  onAdd: (component: ComponentRecord) => void;
}

const categories = [
  'all',
  'wings',
  'fuselage',
  'engines',
  'landing-gear',
  'control-surfaces',
  'propellers',
  'fuel-systems',
  'avionics'
] as const;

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
  const [category, setCategory] = useState<(typeof categories)[number]>('all');
  const deferredQuery = useDeferredValue(query);

  const visibleComponents = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();

    return components.filter((component) => {
      const matchesCategory = category === 'all' || component.category === category;
      const haystack = [
        component.name,
        component.manufacturer,
        component.model,
        component.description
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return matchesCategory && (needle.length === 0 || haystack.includes(needle));
    });
  }, [category, components, deferredQuery]);

  return (
    <section className="library" aria-labelledby="parts-library-title">
      <div className="library__head">
        <h2 className="library__title" id="parts-library-title">
          Parts library
        </h2>
        <span className="library__count">
          {visibleComponents.length} of {components.length}
        </span>
      </div>

      <label className="search">
        <span className="sr-only">Search the parts library</span>
        <Icon name="search" size={15} className="search__icon" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search parts, makers, models"
        />
      </label>

      <div className="chips" role="group" aria-label="Filter parts by category">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            className="chip"
            aria-pressed={category === item}
            onClick={() => setCategory(item)}
          >
            {item === 'all' ? 'All parts' : formatCategory(item)}
          </button>
        ))}
      </div>

      <div className="library__list">
        {visibleComponents.map((component) => (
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

        {visibleComponents.length === 0 ? (
          <div className="part__empty">
            No parts match that search. Try a different maker, model, or category.
          </div>
        ) : null}
      </div>

      <Badge tone="quiet" title="Provenance-aware catalogue arrives in Phase 03">
        Seed preview
      </Badge>
    </section>
  );
}
