import { useEffect, useState } from 'react';
import { AIRCRAFT_PRESETS } from '../../data/aircraftPresets.ts';
import type { AircraftConfiguration } from '../../types/aerospace';
import type { SavedConfigurationSummary } from '../../domain/serialization';
import { Badge } from '../ui/Badge';
import { Icon } from '../ui/Icon';

interface ConfigurationDialogProps {
  open: boolean;
  aircraft: AircraftConfiguration;
  saved: SavedConfigurationSummary[];
  savedAt?: string;
  draft: boolean;
  storageAvailable: boolean;
  onClose: () => void;
  onSave: () => void;
  onLoad: (id: string) => void;
  onDelete: (id: string) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onReset: () => void;
  onLoadPreset: (id: string) => void;
}

function formatSavedAt(value?: string): string {
  if (!value) {
    return 'Not saved yet';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function ConfigurationDialog({
  open,
  aircraft,
  saved,
  savedAt,
  draft,
  storageAvailable,
  onClose,
  onSave,
  onLoad,
  onDelete,
  onExport,
  onImport,
  onReset,
  onLoadPreset
}: ConfigurationDialogProps) {
  const [preset, setPreset] = useState<string>(AIRCRAFT_PRESETS[0]?.id ?? 'f16');

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="config-dialog-title">
        <header className="dialog__head">
          <div>
            <p className="dialog__eyebrow">Versioned configurations</p>
            <h2 className="dialog__title" id="config-dialog-title">
              Aircraft records
            </h2>
          </div>
          <button
            type="button"
            className="button button--icon button--quiet"
            aria-label="Close configuration dialog"
            onClick={onClose}
          >
            <Icon name="close" size={15} />
          </button>
        </header>

        <div className="dialog__body">
          <section className="dialog__section" aria-labelledby="current-config-title">
            <h3 className="dialog__section-title" id="current-config-title">
              Current configuration
            </h3>
            <div className="dialog__current">
              <div>
                <p className="dialog__current-name">{aircraft.name}</p>
                <p className="dialog__current-meta">
                  Revision {aircraft.version} · schema {aircraft.schemaVersion} ·{' '}
                  {aircraft.components.length}{' '}
                  {aircraft.components.length === 1 ? 'part' : 'parts'}
                </p>
              </div>
              <div className="dialog__current-state">
                <Badge tone={draft ? 'caution' : 'good'}>
                  {draft ? 'Unsaved changes' : 'Saved state'}
                </Badge>
                <span>{formatSavedAt(savedAt)}</span>
              </div>
            </div>

            <div className="dialog__actions">
              <button
                type="button"
                className="button button--primary"
                onClick={onSave}
                disabled={!storageAvailable}
                title={
                  storageAvailable
                    ? 'Save this configuration in this browser'
                    : 'Browser storage is unavailable'
                }
              >
                <Icon name="save" size={14} />
                Save revision
              </button>
              <button type="button" className="button button--ghost" onClick={onExport}>
                <Icon name="download" size={14} />
                Export JSON
              </button>
              <label className="button button--ghost dialog__file">
                <Icon name="upload" size={14} />
                Import JSON
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      onImport(file);
                    }
                    event.target.value = '';
                  }}
                />
              </label>
              <button type="button" className="button button--ghost" onClick={onReset}>
                <Icon name="reset" size={14} />
                Reset baseline
              </button>
            </div>

            <div className="dialog__preset">
              <label>
                <span>Load a complete reference aircraft</span>
                <select value={preset} onChange={(event) => setPreset(event.target.value)}>
                  {AIRCRAFT_PRESETS.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label} ({entry.role})
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="button button--quiet"
                onClick={() => onLoadPreset(preset)}
              >
                Load all sections
              </button>
            </div>

            {!storageAvailable ? (
              <p className="dialog__warning">
                Browser storage is unavailable, so revisions cannot be saved here. Export and import
                JSON instead.
              </p>
            ) : null}
          </section>

          <section className="dialog__section" aria-labelledby="saved-config-title">
            <h3 className="dialog__section-title" id="saved-config-title">
              Saved in this browser
            </h3>

            {saved.length === 0 ? (
              <p className="dialog__empty">
                No saved revisions yet. Saving stores the full configuration, including attachment
                references and experimental overrides.
              </p>
            ) : (
              <ul className="saved-list">
                {saved.map((entry) => (
                  <li className="saved-item" key={entry.id}>
                    <div className="saved-item__body">
                      <p className="saved-item__name">{entry.name}</p>
                      <p className="saved-item__meta">
                        Revision {entry.version} · {entry.componentCount}{' '}
                        {entry.componentCount === 1 ? 'part' : 'parts'} ·{' '}
                        {formatSavedAt(entry.savedAt)}
                      </p>
                    </div>
                    <div className="saved-item__actions">
                      <button
                        type="button"
                        className="button button--small button--ghost"
                        onClick={() => onLoad(entry.id)}
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        className="button button--small button--quiet"
                        onClick={() => onDelete(entry.id)}
                        aria-label={`Delete saved revision of ${entry.name}`}
                      >
                        <Icon name="trash" size={13} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="dialog__footnote">
            Saves live in this browser only. Exported JSON uses schema version{' '}
            {aircraft.schemaVersion} and keeps catalogue references, attachment IDs, and override
            history intact.
          </p>
        </div>
      </div>
    </div>
  );
}
