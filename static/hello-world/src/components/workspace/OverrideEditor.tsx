import { useEffect, useState, type FormEvent } from 'react';
import type { CatalogueRecord, ComponentInstance } from '../../types/aerospace';
import {
  findOverride,
  formatOverrideValue,
  originalValue,
  overrideSpecs,
  validateOverrideInput,
  type OverrideParameterSpec,
  type OverrideValue
} from '../../domain/overrides';
import { Badge } from '../ui/Badge';
import { Icon } from '../ui/Icon';

interface OverrideEditorProps {
  record: CatalogueRecord;
  instance: ComponentInstance;
  onApply: (parameter: string, value: OverrideValue, reason: string) => string | undefined;
  onRemove: (parameter: string) => void;
}

function textOf(value: OverrideValue | undefined): string {
  if (value === undefined) {
    return '';
  }

  if (typeof value === 'object' && value !== null) {
    return String(value.value);
  }

  return String(value);
}

function parseValue(spec: OverrideParameterSpec, text: string): OverrideValue | undefined {
  if (spec.kind === 'quantity') {
    const numeric = Number(text);
    return Number.isFinite(numeric) ? { value: numeric, unit: spec.unit ?? '' } : undefined;
  }

  if (spec.kind === 'number') {
    const numeric = Number(text);
    return Number.isFinite(numeric) ? numeric : undefined;
  }

  if (spec.kind === 'boolean') {
    return text === 'true';
  }

  return text;
}

function formatRecordedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

/**
 * Experimental override editor.
 *
 * The catalogue value is always shown as "Original"; the instance value is
 * shown as "Modified". Applying an override creates a new override record and
 * leaves the catalogue untouched.
 */
export function OverrideEditor({ record, instance, onApply, onRemove }: OverrideEditorProps) {
  const specs = overrideSpecs(record);

  return (
    <div className="inspector__section">
      <div className="section-head">
        <h3 className="inspector__section-title">Experimental overrides</h3>
        <Badge tone="quiet" title="Overrides never modify the catalogue record.">
          Catalogue unchanged
        </Badge>
      </div>

      <p className="provenance-note">
        Supported parameters only. Each override keeps the original catalogue value beside the
        modified value and records why it was changed.
      </p>

      <div className="override-list">
        {specs.map((spec) => (
          <OverrideRow
            key={`${instance.instanceId}:${spec.key}`}
            spec={spec}
            record={record}
            instance={instance}
            onApply={onApply}
            onRemove={onRemove}
          />
        ))}
      </div>
    </div>
  );
}

function OverrideRow({
  spec,
  record,
  instance,
  onApply,
  onRemove
}: {
  spec: OverrideParameterSpec;
  record: CatalogueRecord;
  instance: ComponentInstance;
  onApply: (parameter: string, value: OverrideValue, reason: string) => string | undefined;
  onRemove: (parameter: string) => void;
}) {
  const existing = findOverride(instance, spec.key);
  const original = originalValue(record, spec.key);
  const currentText = textOf(existing?.overrideValue ?? original);
  const [valueText, setValueText] = useState(currentText);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setValueText(currentText);
  }, [instance.instanceId, currentText]);

  const submit = (event: FormEvent) => {
    event.preventDefault();

    const value = parseValue(spec, valueText);
    if (value === undefined) {
      setError('Enter a finite numeric value.');
      return;
    }

    const validation = validateOverrideInput(record, spec.key, value, reason);
    if (!validation.ok) {
      setError(validation.error ?? 'The override could not be applied.');
      return;
    }

    const failure = onApply(spec.key, value, reason);
    if (failure) {
      setError(failure);
      return;
    }

    setError(null);
    setReason('');
  };

  return (
    <form className="override-row" data-overridden={Boolean(existing)} onSubmit={submit}>
      <div className="override-row__head">
        <span className="override-row__name">
          {spec.label}
          {spec.unit ? <span className="override-row__unit"> · {spec.unit}</span> : null}
        </span>
        {existing ? <Badge tone="caution">Modified</Badge> : <span className="override-row__origin">Catalogue</span>}
      </div>

      <div className="override-row__values">
        <span className="override-row__value">
          <span>Original</span>
          <strong>{original === undefined ? '—' : formatOverrideValue(original)}</strong>
        </span>
        <span className="override-row__arrow" aria-hidden="true">
          →
        </span>
        <span className="override-row__value override-row__value--modified">
          <span>Modified</span>
          <strong>{existing ? formatOverrideValue(existing.overrideValue) : '—'}</strong>
        </span>
      </div>

      <div className="override-row__form">
        <label className="field">
          <span className="field__label">Experimental value</span>
          {spec.kind === 'boolean' ? (
            <select value={valueText} onChange={(event) => setValueText(event.target.value)}>
              <option value="true">True</option>
              <option value="false">False</option>
            </select>
          ) : (
            <input
              type={spec.kind === 'text' ? 'text' : 'number'}
              step="any"
              value={valueText}
              onChange={(event) => setValueText(event.target.value)}
            />
          )}
        </label>

        <label className="field field--wide">
          <span className="field__label">Reason</span>
          <input
            type="text"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Why is this experiment needed?"
          />
        </label>

        <div className="override-row__actions">
          <button type="submit" className="button button--small button--primary">
            {existing ? 'Update' : 'Apply'}
          </button>
          {existing ? (
            <button
              type="button"
              className="button button--small button--ghost"
              onClick={() => {
                onRemove(spec.key);
                setError(null);
              }}
            >
              <Icon name="reset" size={13} />
              Revert
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p className="override-row__error" role="alert">
          {error}
        </p>
      ) : null}

      {existing ? (
        <p className="override-row__meta">
          Recorded {formatRecordedAt(existing.createdAt)} · {existing.reason}
        </p>
      ) : null}
    </form>
  );
}
